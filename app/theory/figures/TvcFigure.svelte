<script>
  import { Tween } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import { untrack } from 'svelte';

  let { step = 0 } = $props();

  // Baseline RK-1 parameters from docs/theory/tvc-basics.md and docs/phase2-rocket/01-design.md
  const F = 10.4; // hover thrust (N)
  const I = 0.019; // pitch inertia (kg*m^2)
  const DEG = Math.PI / 180;

  let bodyDeg = $state(0);
  let deltaDeg = $state(0);
  let leverM = $state(0.093);

  const reducedMotion = () =>
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const animBody = new Tween(0, { duration: 480, easing: cubicOut });
  const animDelta = new Tween(0, { duration: 480, easing: cubicOut });
  const animLever = new Tween(0.093, { duration: 480, easing: cubicOut });

  let lastStep = -1;
  $effect(() => {
    const s = step;
    if (s === lastStep) return;
    lastStep = s;

    if (s === 0) {
      bodyDeg = 0;
      deltaDeg = 0;
      leverM = 0.093;
    } else if (s === 1) {
      bodyDeg = 11;
      deltaDeg = 0;
      leverM = 0.093;
    } else if (s === 2) {
      bodyDeg = 11;
      deltaDeg = -6.5;
      leverM = 0.093;
    } else if (s === 3) {
      bodyDeg = 11;
      deltaDeg = -6.5;
      leverM = 0.093;
    } else {
      bodyDeg = 8;
      deltaDeg = -5.5;
      leverM = 0.093;
    }
  });

  $effect(() => {
    const dur = reducedMotion() ? 0 : 420;
    const b = bodyDeg;
    const d = deltaDeg;
    const l = leverM;
    untrack(() => {
      animBody.set(b, { duration: dur });
      animDelta.set(d, { duration: dur });
      animLever.set(l, { duration: dur });
    });
  });

  // Positive deltaDeg in UI = nozzle tilts right (creating clockwise nose torque);
  // Negative deltaDeg = nozzle tilts left (restoring counter-clockwise torque when nose leans right).
  const bDeg = $derived(animBody.current);
  const dDeg = $derived(animDelta.current);
  const lM = $derived(animLever.current);

  const dRad = $derived(dDeg * DEG);
  const sideForce = $derived(F * Math.sin(dRad));
  const torque = $derived(sideForce * lM);
  const alpha = $derived(torque / I);
  const plantGain = $derived((F * lM) / I);

  // SVG layout coordinates (pivot is placed at origin inside rotated body group)
  const pivotX = 180;
  const pivotY = 232;
  const pxPerM = 1100; // 0.093 m -> ~102 px
  const leverPx = $derived(lM * pxPerM);
  const cgLocalY = $derived(-leverPx);

  // In SVG (X right, Y down):
  // Rocket body rotates clockwise by +bDeg (nose leans right).
  // Motor assembly swings nozzle LEFT when dDeg < 0, which corresponds to SVG rotation (-dDeg)
  // around the pivot: verify -> SVG rotate(a) moves (0, +h) by (-h sin a, +h cos a).
  // With a = -dDeg > 0 (when dDeg < 0), bottom moves LEFT (-x) and thrust vector (0, -len) tilts RIGHT (+x).
  const motorSvgRot = $derived(-dDeg);
  const thrustLen = 96;
  const perpArmPx = $derived(leverPx * Math.sin(-dRad));
  const showDecomp = $derived(step >= 3 || Math.abs(dDeg) > 0.3);
  const showArm = $derived(step >= 2 || Math.abs(dDeg) > 0.3);
</script>

<figure class="fig-card">
  <div class="fig-head">
    <span class="mono">Figure 1 · Force &amp; moment geometry</span>
    <span class="mono fig-step">Step {step + 1} / 5</span>
  </div>

  <svg viewBox="0 0 360 320" class="fig-svg" role="img" aria-label="Side view of the TVC rocket showing centre of gravity, gimbal pivot, lever arm, and thrust vector">
    <defs>
      <marker id="arr-indigo" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--indigo)" />
      </marker>
      <marker id="arr-ink" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--ink)" />
      </marker>
      <marker id="arr-muted" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
        <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--muted)" />
      </marker>
    </defs>

    <!-- Vertical world reference -->
    <line x1={pivotX} y1="18" x2={pivotX} y2="306" stroke="var(--hair)" stroke-dasharray="4 4" />
    <text x={pivotX + 6} y="26" class="svg-mono" fill="var(--muted)">vertical</text>

    <!-- Rocket body frame rotated by body tilt bDeg around pivot -->
    <g transform="translate({pivotX}, {pivotY}) rotate({bDeg})">
      <!-- Splayed landing legs -->
      <line x1="-18" y1="-44" x2="-58" y2="56" stroke="var(--muted)" stroke-width="2" />
      <line x1="18" y1="-44" x2="58" y2="56" stroke="var(--muted)" stroke-width="2" />
      <line x1="-63" y1="56" x2="-53" y2="56" stroke="var(--ink)" stroke-width="2.5" />
      <line x1="53" y1="56" x2="63" y2="56" stroke="var(--ink)" stroke-width="2.5" />

      <!-- Carbon rods & stack plates silhouette -->
      <line x1="-17" y1="-182" x2="-17" y2="4" stroke="var(--ink)" stroke-width="1.5" />
      <line x1="17" y1="-182" x2="17" y2="4" stroke="var(--ink)" stroke-width="1.5" />
      <rect x="-24" y="-48" width="48" height="6" fill="var(--paper)" stroke="var(--ink)" stroke-width="1.2" />
      <rect x="-21" y="-92" width="42" height="10" fill="var(--paper)" stroke="var(--ink)" stroke-width="1.2" />
      <rect x="-21" y="-134" width="42" height="6" fill="var(--paper)" stroke="var(--ink)" stroke-width="1.2" />
      <rect x="-21" y="-176" width="42" height="6" fill="var(--paper)" stroke="var(--ink)" stroke-width="1.2" />
      <!-- Antenna mast -->
      <line x1="0" y1="-176" x2="0" y2="-202" stroke="var(--muted)" stroke-width="1.2" />

      <!-- Body centerline -->
      <line x1="0" y1="-195" x2="0" y2="68" stroke="var(--hair)" stroke-dasharray="2 3" />

      <!-- Lever arm L dimension line -->
      {#if leverPx > 12}
        <line x1="-38" y1="0" x2="-38" y2={cgLocalY} stroke="var(--muted)" stroke-width="1" />
        <line x1="-42" y1="0" x2="-34" y2="0" stroke="var(--muted)" stroke-width="1" />
        <line x1="-42" y1={cgLocalY} x2="-34" y2={cgLocalY} stroke="var(--muted)" stroke-width="1" />
        <text x="-46" y={cgLocalY / 2 + 3} text-anchor="end" class="svg-mono" fill="var(--ink)">L = {lM.toFixed(3)} m</text>
      {:else}
        <text x="-44" y="4" text-anchor="end" class="svg-mono" fill="var(--indigo)">L = 0</text>
      {/if}

      <!-- Gimballed coaxial motor assembly -->
      <g transform="rotate({motorSvgRot})">
        <!-- Motor tube & cage outline -->
        <rect x="-8" y="-16" width="16" height="54" fill="var(--paper)" stroke="var(--ink)" stroke-width="1.3" />
        <!-- Upper and lower 9-inch prop discs (side view) -->
        <line x1="-34" y1="16" x2="34" y2="16" stroke="var(--ink)" stroke-width="2" />
        <line x1="-34" y1="24" x2="34" y2="24" stroke="var(--ink)" stroke-width="2" />
        <rect x="-37" y="10" width="74" height="22" fill="none" stroke="var(--muted)" stroke-width="1" stroke-dasharray="3 2" />

        <!-- Extended thrust line -->
        <line x1="0" y1="36" x2="0" y2={cgLocalY - 38} stroke="var(--indigo)" stroke-width="1" stroke-dasharray="4 3" opacity={showArm ? 0.65 : 0.25} />

        <!-- Thrust vector F -->
        <line x1="0" y1="22" x2="0" y2={22 - thrustLen} stroke="var(--indigo)" stroke-width="2.6" marker-end="url(#arr-indigo)" />
        <text x="8" y={22 - thrustLen + 8} class="svg-mono" fill="var(--indigo)">F = {F.toFixed(1)} N</text>
      </g>

      <!-- Lateral side force and axial decomposition at pivot -->
      {#if showDecomp && Math.abs(dDeg) > 0.25}
        {@const fxLen = Math.sign(sideForce) * Math.min(72, Math.max(18, Math.abs(sideForce) * 34))}
        <!-- Note: negative dDeg gives sideForce < 0, which pushes pivot RIGHT (+x) in body frame -->
        {@const sidePx = -fxLen}
        <line x1="0" y1="0" x2={sidePx} y2="0" stroke="var(--ink)" stroke-width="2" marker-end="url(#arr-ink)" />
        <text x={sidePx + (sidePx >= 0 ? 6 : -6)} y="-7" text-anchor={sidePx >= 0 ? 'start' : 'end'} class="svg-mono" fill="var(--ink)">
          F sin δ = {Math.abs(sideForce).toFixed(2)} N
        </text>
      {/if}

      <!-- Perpendicular moment arm from CG to tilted thrust line -->
      {#if showArm && Math.abs(perpArmPx) > 2 && leverPx > 8}
        {@const sinA = Math.sin(-dRad)}
        {@const cosA = Math.cos(-dRad)}
        <!-- Closest point on thrust line x'=0 to CG (0, -L) is at distance d_perp = L sin(a) -->
        {@const footX = leverPx * sinA * cosA}
        {@const footY = -leverPx * sinA * sinA}
        <line x1="0" y1={cgLocalY} x2={footX} y2={footY} stroke="var(--indigo)" stroke-width="1.4" stroke-dasharray="2 2" />
        <circle cx={footX} cy={footY} r="2.2" fill="var(--indigo)" />
      {/if}

      <!-- Gimbal pivot dot -->
      <circle cx="0" cy="0" r="4.5" fill="var(--indigo)" stroke="var(--paper)" stroke-width="1.5" />
      <text x="12" y="13" class="svg-mono" fill="var(--muted)">pivot</text>

      <!-- Centre of Gravity marker -->
      <g transform="translate(0, {cgLocalY})">
        <circle cx="0" cy="0" r="7" fill="var(--paper)" stroke="var(--ink)" stroke-width="1.5" />
        <path d="M 0 -7 A 7 7 0 0 1 7 0 L 0 0 Z M 0 7 A 7 7 0 0 1 -7 0 L 0 0 Z" fill="var(--ink)" />
        <text x="12" y="4" class="svg-mono" fill="var(--ink)">CG</text>

        <!-- Curved torque arrow about CG -->
        {#if Math.abs(torque) > 0.002}
          {@const ccw = torque < 0}
          {#if ccw}
            <path d="M 22 -8 A 24 24 0 0 0 -18 -16" fill="none" stroke="var(--indigo)" stroke-width="2" marker-end="url(#arr-indigo)" />
          {:else}
            <path d="M -22 -8 A 24 24 0 0 1 18 -16" fill="none" stroke="var(--indigo)" stroke-width="2" marker-end="url(#arr-indigo)" />
          {/if}
        {/if}
      </g>
    </g>

    <!-- Angle readouts in corner -->
    <text x="12" y="22" class="svg-mono" fill="var(--ink)">θ = {bDeg.toFixed(1)}°</text>
    <text x="12" y="38" class="svg-mono" fill="var(--indigo)">δ = {dDeg.toFixed(1)}°</text>
  </svg>

  <div class="fig-metrics">
    <div><span class="mono">Side force</span><b>{Math.abs(sideForce).toFixed(2)} N</b></div>
    <div><span class="mono">Torque M</span><b>{Math.abs(torque).toFixed(3)} N·m</b></div>
    <div><span class="mono">Accel α</span><b>{Math.abs(alpha).toFixed(1)} rad/s²</b></div>
    <div><span class="mono">Plant gain G</span><b>{plantGain.toFixed(0)} s⁻²</b></div>
  </div>

  <div class="fig-controls">
    <label class="ctrl">
      <span class="ctrl-top"><span class="mono">Body θ</span><output class="mono">{bodyDeg.toFixed(1)}°</output></span>
      <input type="range" min="-15" max="15" step="0.5" bind:value={bodyDeg} />
    </label>
    <label class="ctrl">
      <span class="ctrl-top"><span class="mono">Gimbal δ</span><output class="mono">{deltaDeg.toFixed(1)}°</output></span>
      <input type="range" min="-7" max="7" step="0.1" bind:value={deltaDeg} />
    </label>
    <label class="ctrl">
      <span class="ctrl-top"><span class="mono">Lever L</span><output class="mono">{(leverM * 1000).toFixed(0)} mm</output></span>
      <input type="range" min="0" max="0.16" step="0.002" bind:value={leverM} />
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
    max-height: 44vh;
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
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 6px 8px;
      margin-top: 6px;
    }
    .fig-svg {
      max-height: 25vh;
    }
  }
</style>
