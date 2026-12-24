<script>
  import Scrolly from './Scrolly.svelte';
  import TvcFigure from './figures/TvcFigure.svelte';
  import GimbalFigure from './figures/GimbalFigure.svelte';
  import ControlFigure from './figures/ControlFigure.svelte';
  import SizingFigure from './figures/SizingFigure.svelte';

  let tvcStep = $state(0);
  let gimbalStep = $state(0);
  let controlStep = $state(0);
  let sizingStep = $state(0);
</script>

<article class="theory-page">
  <header class="theory-hero">
    <p class="eyebrow">RK-1 · Flight Mechanics &amp; Sizing</p>
    <h1>How a thrust-vector rocket balances</h1>
    <p class="lead">
      At hover and lift-off, aerodynamic fins generate no restoring force. The rocket stays
      upright by tilting its coaxial thrust vector through a two-axis gimbal under closed-loop
      attitude control.
    </p>
    <nav class="section-nav" aria-label="Theory sections">
      <a href="#tvc">01 · Thrust vectoring</a>
      <a href="#gimbal">02 · Gimbal kinematics</a>
      <a href="#control">03 · PID control</a>
      <a href="#sizing">04 · Sizing</a>
    </nav>
  </header>

  <!-- SECTION 1: #tvc -->
  <section id="tvc" class="theory-section">
    <div class="section-head">
      <span class="eyebrow">01 / Mechanics</span>
      <h2>How thrust vectoring works</h2>
    </div>

    <div class="scrolly-grid">
      <div class="scrolly-text">
        <Scrolly bind:value={tvcStep}>
          <div class="step" class:active={tvcStep === 0} data-step="0" role="button" tabindex="0" onclick={() => (tvcStep = 0)} onkeydown={(e) => e.key === 'Enter' && (tvcStep = 0)}>
            <span class="step-tag">Step 01 · Zero airspeed</span>
            <h3>Fins need airflow; a gimbal works at zero speed</h3>
            <p>
              Conventional rockets fly straight because tail fins hold the centre of pressure behind
              the centre of gravity (CG). At lift-off, hover, and vertical landing, airspeed is near
              zero and fins produce no moment.
            </p>
            <p>
              On RK-1, the CG sits 352 mm above the ground plane and the gimbal pivot sits at 274 mm,
              leaving a lever arm <math><mi>L</mi><mo>=</mo><mn>0.078</mn><mtext>&nbsp;m</mtext></math>.
              When the gimbal angle is zero, the thrust line passes straight through the CG and
              produces no torque.
            </p>
          </div>

          <div class="step" class:active={tvcStep === 1} data-step="1" role="button" tabindex="0" onclick={() => (tvcStep = 1)} onkeydown={(e) => e.key === 'Enter' && (tvcStep = 1)}>
            <span class="step-tag">Step 02 · Inverted pendulum</span>
            <h3>Why the vehicle has no passive stability</h3>
            <p>
              Because the thrust source is below the CG, tilting the rocket by an angle
              <math><mi>θ</mi></math> creates no self-righting moment. Gravity pulls straight down
              through the CG while an unvectored thrust vector pushes straight along the tilted body
              axis, also through the CG.
            </p>
            <p>
              Like a broomstick balanced on a finger, the unsteered airframe behaves as an inverted
              pendulum: attitude error persists or grows unless the controller actively deflects the
              thrust line.
            </p>
          </div>

          <div class="step" class:active={tvcStep === 2} data-step="2" role="button" tabindex="0" onclick={() => (tvcStep = 2)} onkeydown={(e) => e.key === 'Enter' && (tvcStep = 2)}>
            <span class="step-tag">Step 03 · Passing below the CG</span>
            <h3>Why the thrust pivot must sit away from the CG</h3>
            <p>
              Tilting the coaxial motor unit by gimbal angle <math><mi>δ</mi></math> angles the
              thrust line away from the body axis so it misses the CG by perpendicular arm
              <math><mi>L</mi><mo>sin</mo><mi>δ</mi></math>.
            </p>
            <p>
              When the nose leans right, the lower end of the motor assembly swings left. That pushes
              the pivot to the right and creates a counter-clockwise restoring torque about the CG.
              If the thrust line passed directly through the CG (<math><mi>L</mi><mo>=</mo><mn>0</mn></math>),
              tilting the gimbal would generate zero control torque.
            </p>
          </div>

          <div class="step" class:active={tvcStep === 3} data-step="3" role="button" tabindex="0" onclick={() => (tvcStep = 3)} onkeydown={(e) => e.key === 'Enter' && (tvcStep = 3)}>
            <span class="step-tag">Step 04 · Torque and acceleration</span>
            <h3>Side force times lever arm</h3>
            <p>
              Decomposing thrust <math><mi>F</mi></math> at the pivot gives an axial component
              <math><mi>F</mi><mo>cos</mo><mi>δ</mi></math> and a lateral side force
              <math><mi>F</mi><mo>sin</mo><mi>δ</mi></math>. Multiplying the side force by the
              pivot-to-CG distance <math><mi>L</mi></math> gives the restoring torque:
            </p>
            <math display="block">
              <mrow>
                <mi>M</mi>
                <mo>=</mo>
                <mi>F</mi>
                <mo>⋅</mo>
                <mrow><mo>sin</mo><mo>(</mo><mi>δ</mi><mo>)</mo></mrow>
                <mo>⋅</mo>
                <mi>L</mi>
              </mrow>
            </math>
            <p>
              Dividing torque by the pitch or yaw moment of inertia <math><mi>I</mi></math> yields
              angular acceleration <math><mi>α</mi></math>:
            </p>
            <math display="block">
              <mrow>
                <mi>α</mi>
                <mo>=</mo>
                <mfrac><mi>M</mi><mi>I</mi></mfrac>
                <mo>=</mo>
                <mfrac>
                  <mrow><mi>F</mi><mo>sin</mo><mo>(</mo><mi>δ</mi><mo>)</mo><mi>L</mi></mrow>
                  <mi>I</mi>
                </mfrac>
                <mo>≈</mo>
                <mrow><mo>(</mo><mfrac><mrow><mi>F</mi><mi>L</mi></mrow><mi>I</mi></mfrac><mo>)</mo></mrow>
                <mi>δ</mi>
                <mo>=</mo>
                <mi>G</mi><mi>δ</mi>
              </mrow>
            </math>
          </div>

          <div class="step" class:active={tvcStep === 4} data-step="4" role="button" tabindex="0" onclick={() => (tvcStep = 4)} onkeydown={(e) => e.key === 'Enter' && (tvcStep = 4)}>
            <span class="step-tag">Step 05 · Plant gain &amp; axes</span>
            <h3>Two lateral channels and one spin channel</h3>
            <p>
              For RK-1 at hover (<math><mi>F</mi><mo>=</mo><mn>10.9</mn><mtext>&nbsp;N</mtext></math>,
              <math><mi>L</mi><mo>=</mo><mn>0.078</mn><mtext>&nbsp;m</mtext></math>,
              <math><mi>I</mi><mo>=</mo><mn>0.019</mn><mtext>&nbsp;kg·m²</mtext></math>), the plant
              gain is <math><mi>G</mi><mo>≈</mo><mn>45</mn><mtext>&nbsp;rad/s²</mtext></math> per
              radian of gimbal deflection, rising to <math><mn>80</mn><mtext>&nbsp;rad/s²</mtext></math>
              at 19.2 N full thrust.
            </p>
            <p>
              Two orthogonal gimbal axes control pitch and yaw (<math><mo>±</mo><mn>7</mn><mo>°</mo></math>
              mechanical limit, <math><mo>±</mo><mn>6.5</mn><mo>°</mo></math> software limit).
              Contra-rotating coaxial propellers cancel net motor reaction torque and provide yaw
              spin control via differential throttle.
            </p>
          </div>
        </Scrolly>
      </div>

      <div class="scrolly-fig">
        <TvcFigure step={tvcStep} />
      </div>
    </div>
  </section>

  <!-- SECTION 2: #gimbal -->
  <section id="gimbal" class="theory-section">
    <div class="section-head">
      <span class="eyebrow">02 / Kinematics</span>
      <h2>Gimbal kinematics</h2>
    </div>

    <div class="scrolly-grid">
      <div class="scrolly-text">
        <Scrolly bind:value={gimbalStep}>
          <div class="step" class:active={gimbalStep === 0} data-step="0" role="button" tabindex="0" onclick={() => (gimbalStep = 0)} onkeydown={(e) => e.key === 'Enter' && (gimbalStep = 0)}>
            <span class="step-tag">Step 01 · Two nested axes</span>
            <h3>Cardan suspension at one pivot point</h3>
            <p>
              An outer ring pivots about axis 1 on bearings mounted to the fixed airframe. An inner
              collar pivots about the perpendicular axis 2 inside the outer ring and carries the motor. Both axes intersect at the 274 mm pivot height.
            </p>
            <p>
              For small deflections up to <math><mo>±</mo><mn>7</mn><mo>°</mo></math> on both axes,
              geometric cross-axis coupling is roughly
              <math><msub><mi>θ</mi><mi>x</mi></msub><msub><mi>θ</mi><mi>y</mi></msub><mo>/</mo><mn>2</mn><mo>≈</mo><mn>0.003</mn><mtext>&nbsp;rad</mtext></math>
              (<math><mn>0.17</mn><mo>°</mo></math>), so pitch and yaw act independently.
            </p>
          </div>

          <div class="step" class:active={gimbalStep === 1} data-step="1" role="button" tabindex="0" onclick={() => (gimbalStep = 1)} onkeydown={(e) => e.key === 'Enter' && (gimbalStep = 1)}>
            <span class="step-tag">Step 02 · Reduction</span>
            <h3>The ratio between servo and gimbal</h3>
            <p>
              RK-1 pulls each axis with a ball-link pushrod: a 46 mm lever on the motor carrier and a
              20 mm servo arm give <math><mi>r</mi><mo>=</mo><mn>2.3</mn></math> with no tooth backlash.
              The figure shows the same ratio made with teeth,
              <math><msub><mi>N</mi><mi>p</mi></msub><mo>=</mo><mn>20</mn></math> and
              <math><msub><mi>N</mi><mi>s</mi></msub><mo>=</mo><mn>46</mn></math> at module 1:
            </p>
            <math display="block">
              <mrow>
                <mi>r</mi>
                <mo>=</mo>
                <mfrac><msub><mi>N</mi><mi>s</mi></msub><msub><mi>N</mi><mi>p</mi></msub></mfrac>
                <mo>,</mo>
                <mspace width="1.2em" />
                <msub><mi>d</mi><mi>c</mi></msub>
                <mo>=</mo>
                <mfrac>
                  <mrow><mi>m</mi><mo>(</mo><msub><mi>N</mi><mi>p</mi></msub><mo>+</mo><msub><mi>N</mi><mi>s</mi></msub><mo>)</mo></mrow>
                  <mn>2</mn>
                </mfrac>
                <mo>,</mo>
                <mspace width="1.2em" />
                <msub><mi>θ</mi><mi>s</mi></msub>
                <mo>=</mo>
                <mi>r</mi><mi>δ</mi>
              </mrow>
            </math>
            <p>
              At <math><mn>2.3</mn><mo>:</mo><mn>1</mn></math>, a gear pair would sit 33.0 mm apart, and
              <math><mo>±</mo><mn>7</mn><mo>°</mo></math> at the gimbal takes about
              <math><mo>±</mo><mn>17</mn><mo>°</mo></math> of servo travel.
            </p>
          </div>

          <div class="step" class:active={gimbalStep === 2} data-step="2" role="button" tabindex="0" onclick={() => (gimbalStep = 2)} onkeydown={(e) => e.key === 'Enter' && (gimbalStep = 2)}>
            <span class="step-tag">Step 03 · Pushrod horn &amp; lever</span>
            <h3>Linkage geometry when servos sit off-axis</h3>
            <p>
              When servos sit beside or above the gimbal rather than on gear centres, a rigid
              pushrod of length <math><msub><mi>ℓ</mi><mtext>rod</mtext></msub></math> connects a
              servo horn of radius <math><msub><mi>r</mi><mi>h</mi></msub></math> to a gimbal
              lever of arm <math><msub><mi>r</mi><mi>l</mi></msub></math>. Near neutral with the
              horn and lever perpendicular to the rod, small-angle arc lengths match:
            </p>
            <math display="block">
              <mrow>
                <msub><mi>r</mi><mi>h</mi></msub><msub><mi>θ</mi><mi>s</mi></msub>
                <mo>≈</mo>
                <msub><mi>r</mi><mi>l</mi></msub><mi>δ</mi>
                <mspace width="1em" />
                <mo>⇒</mo>
                <mspace width="1em" />
                <mfrac><msub><mi>θ</mi><mi>s</mi></msub><mi>δ</mi></mfrac>
                <mo>≈</mo>
                <mfrac><msub><mi>r</mi><mi>l</mi></msub><msub><mi>r</mi><mi>h</mi></msub></mfrac>
              </mrow>
            </math>
            <p>
              At larger angles, the exact servo angle satisfies the rigid-rod distance constraint
              between the horn tip and the tilted gimbal ear, introducing slight cosine
              foreshortening and cross-axis coupling:
            </p>
            <math display="block">
              <mrow>
                <mo>‖</mo>
                <msub><mi mathvariant="bold">p</mi><mtext>tip</mtext></msub><mo>(</mo><msub><mi>θ</mi><mi>s</mi></msub><mo>)</mo>
                <mo>−</mo>
                <msub><mi mathvariant="bold">p</mi><mtext>ear</mtext></msub><mo>(</mo><mi>δ</mi><mo>)</mo>
                <mo>‖</mo>
                <mo>=</mo>
                <msub><mi>ℓ</mi><mtext>rod</mtext></msub>
              </mrow>
            </math>
          </div>

          <div class="step" class:active={gimbalStep === 3} data-step="3" role="button" tabindex="0" onclick={() => (gimbalStep = 3)} onkeydown={(e) => e.key === 'Enter' && (gimbalStep = 3)}>
            <span class="step-tag">Step 04 · Torque &amp; resolution</span>
            <h3>Why reduction shrinks quantisation error</h3>
            <p>
              If the thrust line passes at offset <math><mi>d</mi></math> from the pivot, thrust
              creates a steady holding load plus bearing friction <math><msub><mi>M</mi><mi>f</mi></msub></math>.
              Reduction <math><mi>r</mi></math> divides both the servo torque required and each
              servo pulse-width step <math><mi>Δ</mi><msub><mi>θ</mi><mtext>servo</mtext></msub></math>:
            </p>
            <math display="block">
              <mrow>
                <msub><mi>M</mi><mtext>servo</mtext></msub>
                <mo>=</mo>
                <mfrac>
                  <mrow><mi>F</mi><mi>d</mi><mo>sin</mo><mi>δ</mi><mo>+</mo><msub><mi>M</mi><mi>f</mi></msub></mrow>
                  <mi>r</mi>
                </mfrac>
                <mo>,</mo>
                <mspace width="1.2em" />
                <mi>Δ</mi><mi>δ</mi>
                <mo>=</mo>
                <mfrac><mrow><mi>Δ</mi><msub><mi>θ</mi><mtext>servo</mtext></msub></mrow><mi>r</mi></mfrac>
              </mrow>
            </math>
            <p>
              At <math><mn>0.09</mn><mo>°</mo></math> per microsecond at the servo
              (<math><mn>90</mn><mo>°</mo><mo>/</mo><mn>1000</mn><mtext>&nbsp;µs</mtext></math>),
              a <math><mn>2.3</mn><mo>:</mo><mn>1</mn></math> reduction gives <math><mn>0.039</mn><mo>°</mo></math>
              per microsecond at the gimbal and more than doubles the torque, at the cost of slew speed
              (<math><mn>290</mn><mo>°</mo><mo>/</mo><mtext>s</mtext></math> with a 0.09 s per 60° servo).
            </p>
          </div>
        </Scrolly>
      </div>

      <div class="scrolly-fig">
        <GimbalFigure step={gimbalStep} />
      </div>
    </div>
  </section>

  <!-- SECTION 3: #control -->
  <section id="control" class="theory-section">
    <div class="section-head">
      <span class="eyebrow">03 / Control</span>
      <h2>PID attitude control</h2>
    </div>

    <div class="scrolly-grid">
      <div class="scrolly-text">
        <Scrolly bind:value={controlStep}>
          <div class="step" class:active={controlStep === 0} data-step="0" role="button" tabindex="0" onclick={() => (controlStep = 0)} onkeydown={(e) => e.key === 'Enter' && (controlStep = 0)}>
            <span class="step-tag">Step 01 · Control law</span>
            <h3>Feedback stabilizes the double integrator</h3>
            <p>
              About one axis for small angles, the rocket follows
              <math><mover><mi>θ</mi><mo>¨</mo></mover><mo>=</mo><mi>G</mi><mi>δ</mi><mo>+</mo><mi>d</mi><mo>(</mo><mi>t</mi><mo>)</mo></math>,
              coupled with actuator lag (<math><mi>τ</mi><mo>=</mo><mn>30</mn><mtext>&nbsp;ms</mtext></math>),
              a <math><mn>6</mn><mtext>&nbsp;rad/s</mtext></math> rate limit,
              <math><mo>±</mo><mn>7</mn><mo>°</mo></math> travel limits, and loop latency
              <math><msub><mi>T</mi><mi>d</mi></msub><mo>=</mo><mn>8</mn><mtext>&nbsp;ms</mtext></math> at 500 Hz.
            </p>
            <math display="block">
              <mrow>
                <mi>u</mi>
                <mo>=</mo>
                <msub><mi>K</mi><mi>p</mi></msub><mi>e</mi>
                <mo>+</mo>
                <msub><mi>K</mi><mi>i</mi></msub><mo>∫</mo><mi>e</mi><mspace width="0.16em" /><mi>d</mi><mi>t</mi>
                <mo>−</mo>
                <msub><mi>K</mi><mi>d</mi></msub><mi>ω</mi>
                <mo>,</mo>
                <mspace width="1.2em" />
                <mi>e</mi><mo>=</mo><msub><mi>θ</mi><mtext>set</mtext></msub><mo>−</mo><mi>θ</mi>
              </mrow>
            </math>
            <p>
              Derivative action acts directly on the measured gyro rate <math><mi>ω</mi></math>
              rather than differentiating angle estimates, avoiding derivative kick on setpoint
              changes and limiting sensor noise amplification.
            </p>
          </div>

          <div class="step" class:active={controlStep === 1} data-step="1" role="button" tabindex="0" onclick={() => (controlStep = 1)} onkeydown={(e) => e.key === 'Enter' && (controlStep = 1)}>
            <span class="step-tag">Step 02 · Proportional term</span>
            <h3>Kp sets stiffness and natural frequency</h3>
            <p>
              With <math><msub><mi>K</mi><mi>i</mi></msub><mo>=</mo><mn>0</mn></math> and
              <math><msub><mi>K</mi><mi>d</mi></msub><mo>=</mo><mn>0</mn></math>, the gimbal command
              is proportional to angle error. This provides a restoring spring torque with undamped
              natural frequency:
            </p>
            <math display="block">
              <mrow>
                <msub><mi>ω</mi><mi>n</mi></msub>
                <mo>=</mo>
                <msqrt><mrow><mi>G</mi><msub><mi>K</mi><mi>p</mi></msub></mrow></msqrt>
              </mrow>
            </math>
            <p>
              Without rate damping, a double integrator oscillates indefinitely—and with 30 ms of
              actuator lag plus 8 ms of loop delay, the phase lag pushes a pure proportional loop
              into growing oscillation.
            </p>
          </div>

          <div class="step" class:active={controlStep === 2} data-step="2" role="button" tabindex="0" onclick={() => (controlStep = 2)} onkeydown={(e) => e.key === 'Enter' && (controlStep = 2)}>
            <span class="step-tag">Step 03 · Derivative term</span>
            <h3>Kd adds damping</h3>
            <p>
              Adding <math><msub><mi>K</mi><mi>d</mi></msub><mo>=</mo><mn>0.21</mn></math> opposes
              angular velocity, setting the closed-loop damping ratio <math><mi>ζ</mi></math>.
              Gains follow directly from the plant gain <math><mi>G</mi></math> for a chosen
              <math><msub><mi>ω</mi><mi>n</mi></msub></math> and <math><mi>ζ</mi><mo>≈</mo><mn>0.7</mn></math>:
            </p>
            <math display="block">
              <mrow>
                <mi>ζ</mi>
                <mo>=</mo>
                <mfrac>
                  <mrow><mi>G</mi><msub><mi>K</mi><mi>d</mi></msub></mrow>
                  <mrow><mn>2</mn><msub><mi>ω</mi><mi>n</mi></msub></mrow>
                </mfrac>
                <mo>,</mo>
                <mspace width="1.2em" />
                <msub><mi>K</mi><mi>p</mi></msub>
                <mo>=</mo>
                <mfrac><msubsup><mi>ω</mi><mi>n</mi><mn>2</mn></msubsup><mi>G</mi></mfrac>
                <mo>,</mo>
                <mspace width="1.2em" />
                <msub><mi>K</mi><mi>d</mi></msub>
                <mo>=</mo>
                <mfrac>
                  <mrow><mn>2</mn><mi>ζ</mi><msub><mi>ω</mi><mi>n</mi></msub></mrow>
                  <mi>G</mi>
                </mfrac>
              </mrow>
            </math>
            <p>
              The 4° initial attitude offset now settles smoothly in well under a second.
            </p>
          </div>

          <div class="step" class:active={controlStep === 3} data-step="3" role="button" tabindex="0" onclick={() => (controlStep = 3)} onkeydown={(e) => e.key === 'Enter' && (controlStep = 3)}>
            <span class="step-tag">Step 04 · Integral term</span>
            <h3>Ki trims steady misalignment</h3>
            <p>
              A small clamped integral gain (<math><msub><mi>K</mi><mi>i</mi></msub><mo>≈</mo><mn>0.1</mn><mtext>&nbsp;to&nbsp;</mtext><mn>0.15</mn><mspace width="0.2em" /><msub><mi>K</mi><mi>p</mi></msub></math>)
              accumulates persistent error from CG asymmetry or thrust-line misalignment and holds
              the trim angle needed to return <math><mi>θ</mi></math> to zero.
            </p>
            <p>
              Because plant gain <math><mi>G</mi><mo>=</mo><mi>F</mi><mi>L</mi><mo>/</mo><mi>I</mi></math>
              grows with thrust (roughly with throttle squared), the controller schedules the output
              by <math><mn>0.36</mn><mo>/</mo><msup><mtext>throttle</mtext><mn>2</mn></msup></math>
              around the 60% hover baseline.
            </p>
          </div>

          <div class="step" class:active={controlStep === 4} data-step="4" role="button" tabindex="0" onclick={() => (controlStep = 4)} onkeydown={(e) => e.key === 'Enter' && (controlStep = 4)}>
            <span class="step-tag">Step 05 · Loop latency</span>
            <h3>Delay shrinks the stable bandwidth</h3>
            <p>
              Increasing loop latency from 8 ms to 42 ms removes phase margin even with identical PID
              gains. The closed-loop bandwidth must remain well below the combined actuator lag and
              transport delay:
            </p>
            <math display="block">
              <mrow>
                <msub><mi>ω</mi><mi>n</mi></msub>
                <mo>≤</mo>
                <mfrac>
                  <mn>1</mn>
                  <mrow><mn>3</mn><mo>(</mo><mi>τ</mi><mo>+</mo><msub><mi>T</mi><mi>d</mi></msub><mo>)</mo></mrow>
                </mfrac>
              </mrow>
            </math>
            <p>
              With <math><mi>τ</mi><mo>=</mo><mn>30</mn><mtext>&nbsp;ms</mtext></math> and
              <math><msub><mi>T</mi><mi>d</mi></msub><mo>=</mo><mn>8</mn><mtext>&nbsp;ms</mtext></math>,
              that bound gives <math><msub><mi>ω</mi><mi>n</mi></msub><mo>≤</mo><mn>8.8</mn><mtext>&nbsp;rad/s</mtext></math>.
            </p>
          </div>

          <div class="step" class:active={controlStep === 5} data-step="5" role="button" tabindex="0" onclick={() => (controlStep = 5)} onkeydown={(e) => e.key === 'Enter' && (controlStep = 5)}>
            <span class="step-tag">Step 06 · Interactive tuning</span>
            <h3>Explore gains against delay</h3>
            <p>
              The simulation returns to the RK-1 baseline (<math><msub><mi>K</mi><mi>p</mi></msub><mo>=</mo><mn>1.2</mn></math>,
              <math><msub><mi>K</mi><mi>i</mi></msub><mo>=</mo><mn>0.2</mn></math>,
              <math><msub><mi>K</mi><mi>d</mi></msub><mo>=</mo><mn>0.21</mn></math>,
              <math><msub><mi>T</mi><mi>d</mi></msub><mo>=</mo><mn>8</mn><mtext>&nbsp;ms</mtext></math>,
              <math><mi>G</mi><mo>=</mo><mn>53</mn><mtext>&nbsp;s⁻²</mtext></math>). Adjust the sliders
              to see how overshoot, settling time, and actuator saturation respond.
            </p>
          </div>
        </Scrolly>
      </div>

      <div class="scrolly-fig">
        <ControlFigure step={controlStep} />
      </div>
    </div>
  </section>

  <!-- SECTION 4: #sizing -->
  <section id="sizing" class="theory-section">
    <div class="section-head">
      <span class="eyebrow">04 / Sizing</span>
      <h2>Mass budget, thrust, power &amp; endurance</h2>
    </div>

    <div class="scrolly-grid">
      <div class="scrolly-text">
        <Scrolly bind:value={sizingStep}>
          <div class="step" class:active={sizingStep === 0} data-step="0" role="button" tabindex="0" onclick={() => (sizingStep = 0)} onkeydown={(e) => e.key === 'Enter' && (sizingStep = 0)}>
            <span class="step-tag">Step 01 · Mass budget</span>
            <h3>Every gram comes from the parts list</h3>
            <p>
              Summing the onboard components in the parts list yields 1061.5 g: Power (305 g),
              Structure (296 g), Propulsion (278 g), Gimbal (123 g), Hardware (40 g), and Avionics
              (19.5 g). Mass distribution sets total weight, CG height, and pitch inertia:
            </p>
            <math display="block">
              <mrow>
                <mi>m</mi><mo>=</mo><mo>∑</mo><msub><mi>m</mi><mi>i</mi></msub>
                <mo>,</mo>
                <mspace width="1.2em" />
                <msub><mi>y</mi><mtext>cg</mtext></msub>
                <mo>=</mo>
                <mfrac><mrow><mo>∑</mo><msub><mi>m</mi><mi>i</mi></msub><msub><mi>y</mi><mi>i</mi></msub></mrow><mi>m</mi></mfrac>
                <mo>,</mo>
                <mspace width="1.2em" />
                <mi>I</mi>
                <mo>=</mo>
                <mo>∑</mo><mrow><mo>(</mo><msub><mi>I</mi><mi>i</mi></msub><mo>+</mo><msub><mi>m</mi><mi>i</mi></msub><msubsup><mi>d</mi><mi>i</mi><mn>2</mn></msubsup><mo>)</mo></mrow>
              </mrow>
            </math>
          </div>

          <div class="step" class:active={sizingStep === 1} data-step="1" role="button" tabindex="0" onclick={() => (sizingStep = 1)} onkeydown={(e) => e.key === 'Enter' && (sizingStep = 1)}>
            <span class="step-tag">Step 02 · Thrust to weight</span>
            <h3>Thrust margin drives hover throttle and authority</h3>
            <p>
              At 1.11 kg, vehicle weight is <math><mi>W</mi><mo>=</mo><mi>m</mi><mi>g</mi><mo>=</mo><mn>10.9</mn><mtext>&nbsp;N</mtext></math>.
              With the motor maker's 19.2 N of static thrust from the contra-rotating pair, the thrust-to-weight
              ratio is <math><mtext>TWR</mtext><mo>≈</mo><mn>1.76</mn></math>. Since thrust scales roughly
              with throttle squared, hover sits near <math><mn>75</mn><mo>%</mo></math> throttle:
            </p>
            <math display="block">
              <mrow>
                <mtext>TWR</mtext>
                <mo>=</mo>
                <mfrac><msub><mi>T</mi><mtext>max</mtext></msub><mrow><mi>m</mi><mi>g</mi></mrow></mfrac>
                <mo>,</mo>
                <mspace width="1.2em" />
                <msub><mi>a</mi><mtext>liftoff</mtext></msub>
                <mo>=</mo>
                <mfrac><msub><mi>T</mi><mtext>max</mtext></msub><mi>m</mi></mfrac>
                <mo>−</mo>
                <mi>g</mi>
                <mo>,</mo>
                <mspace width="1.2em" />
                <msub><mtext>throttle</mtext><mtext>hover</mtext></msub>
                <mo>≈</mo>
                <msqrt><mfrac><mn>1</mn><mtext>TWR</mtext></mfrac></msqrt>
              </mrow>
            </math>
          </div>

          <div class="step" class:active={sizingStep === 2} data-step="2" role="button" tabindex="0" onclick={() => (sizingStep = 2)} onkeydown={(e) => e.key === 'Enter' && (sizingStep = 2)}>
            <span class="step-tag">Step 03 · Power &amp; endurance</span>
            <h3>Momentum theory sets hover current</h3>
            <p>
              For a coaxial pair with one 10-inch disc area
              <math><mi>A</mi><mo>=</mo><mi>π</mi><msup><mi>R</mi><mn>2</mn></msup><mo>=</mo><mn>0.0507</mn><mtext>&nbsp;m²</mtext></math>,
              air density <math><mi>ρ</mi><mo>=</mo><mn>1.2</mn><mtext>&nbsp;kg/m³</mtext></math>,
              and coaxial figure of merit <math><mtext>FoM</mtext><mo>≈</mo><mn>0.55</mn></math>:
            </p>
            <math display="block">
              <mrow>
                <msub><mi>P</mi><mtext>ideal</mtext></msub>
                <mo>=</mo>
                <mfrac>
                  <msup><mrow><mo>(</mo><mi>m</mi><mi>g</mi><mo>)</mo></mrow><mrow><mn>3</mn><mo>/</mo><mn>2</mn></mrow></msup>
                  <msqrt><mrow><mn>2</mn><mi>ρ</mi><mi>A</mi></mrow></msqrt>
                </mfrac>
                <mo>,</mo>
                <mspace width="1.2em" />
                <msub><mi>P</mi><mtext>elec</mtext></msub>
                <mo>=</mo>
                <mfrac><msub><mi>P</mi><mtext>ideal</mtext></msub><mtext>FoM</mtext></mfrac>
              </mrow>
            </math>
            <math display="block">
              <mrow>
                <msub><mi>I</mi><mtext>hover</mtext></msub>
                <mo>=</mo>
                <mfrac><msub><mi>P</mi><mtext>elec</mtext></msub><mi>V</mi></mfrac>
                <mo>,</mo>
                <mspace width="1.2em" />
                <msub><mi>t</mi><mtext>hover</mtext></msub>
                <mo>=</mo>
                <mn>60</mn>
                <mo>⋅</mo>
                <mfrac>
                  <mrow><mn>0.8</mn><mspace width="0.16em" /><msub><mi>C</mi><mtext>Ah</mtext></msub></mrow>
                  <msub><mi>I</mi><mtext>hover</mtext></msub>
                </mfrac>
              </mrow>
            </math>
            <p>
              At 10.9 N weight, ideal induced power is 103 W and electrical draw is 187 W
              (<math><mn>16.9</mn><mtext>&nbsp;A</mtext></math> at 11.1 V), giving about 6 minutes of hover
              from 80% of a 2200 mAh 3S pack.
            </p>
          </div>
        </Scrolly>
      </div>

      <div class="scrolly-fig">
        <SizingFigure step={sizingStep} />
      </div>
    </div>
  </section>
</article>

<style>
  :global(*) {
    box-sizing: border-box;
    border-radius: 0;
  }

  .theory-page {
    background: var(--bone);
    color: var(--ink);
    font-family: var(--sans);
    max-width: 1180px;
    margin: 0 auto;
    padding: 36px 24px 96px;
  }

  .eyebrow {
    font-family: var(--mono);
    font-size: 10px;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: var(--muted);
    margin: 0 0 8px;
    display: block;
  }

  .theory-hero {
    padding-bottom: 32px;
    border-bottom: 1px solid var(--hair);
    margin-bottom: 48px;
  }

  .theory-hero h1 {
    font-family: var(--sans);
    font-weight: 400;
    font-size: clamp(36px, 6vw, 68px);
    line-height: 1.02;
    letter-spacing: -0.02em;
    color: var(--ink);
    max-width: 18ch;
    margin: 0 0 18px;
  }

  .lead {
    font-size: 18px;
    line-height: 1.55;
    max-width: 62ch;
    margin: 0 0 24px;
    color: var(--ink);
  }

  .section-nav {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 20px;
    padding-top: 14px;
    border-top: 1px solid var(--hair);
  }

  .section-nav a {
    font-family: var(--mono);
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.03em;
    color: var(--indigo);
    text-decoration: none;
    border-bottom: 1px solid transparent;
    padding: 2px 0;
  }

  .section-nav a:hover {
    color: var(--ink);
    border-bottom-color: var(--ink);
  }

  .theory-section {
    padding: 40px 0 64px;
    border-bottom: 1px solid var(--hair);
    scroll-margin-top: 20px;
  }

  .theory-section:last-child {
    border-bottom: 0;
  }

  .section-head {
    margin-bottom: 28px;
  }

  .section-head h2 {
    font-family: var(--sans);
    font-weight: 400;
    font-size: clamp(28px, 4vw, 42px);
    line-height: 1.08;
    letter-spacing: -0.015em;
    color: var(--indigo);
    margin: 0;
  }

  .scrolly-grid {
    display: grid;
    grid-template-columns: minmax(0, 62ch) minmax(0, 1fr);
    gap: 40px;
    align-items: start;
  }

  .scrolly-text {
    max-width: 62ch;
    min-width: 0;
  }

  .scrolly-fig {
    position: sticky;
    top: 20px;
    min-width: 0;
  }

  .step {
    padding: 20px 20px 22px;
    margin-bottom: 28vh;
    background: var(--paper);
    border: 1px solid var(--hair);
    border-left: 3px solid var(--hair);
    opacity: 0.56;
    cursor: pointer;
    transition: opacity 280ms cubic-bezier(0.22, 1, 0.36, 1),
      border-color 280ms cubic-bezier(0.22, 1, 0.36, 1);
  }

  .step:last-child {
    margin-bottom: 8vh;
  }

  .step.active {
    opacity: 1;
    border-left-color: var(--indigo);
  }

  .step-tag {
    font-family: var(--mono);
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--indigo);
    display: block;
    margin-bottom: 6px;
  }

  .step h3 {
    font-family: var(--sans);
    font-weight: 500;
    font-size: 22px;
    line-height: 1.2;
    color: var(--ink);
    margin: 0 0 10px;
  }

  .step p {
    font-size: 16px;
    line-height: 1.6;
    margin: 0 0 12px;
    color: var(--ink);
  }

  .step p:last-child {
    margin-bottom: 0;
  }

  .step :global(math[display='block']) {
    display: block;
    margin: 14px 0;
    padding: 10px 12px;
    background: var(--bone);
    border: 1px solid var(--hair);
    overflow-x: auto;
    font-size: 1.02rem;
    color: var(--ink);
  }

  @media (max-width: 900px) {
    .theory-page {
      padding: 20px 14px 72px;
    }

    .theory-hero {
      margin-bottom: 28px;
      padding-bottom: 20px;
    }

    .lead {
      font-size: 16px;
    }

    .theory-section {
      padding: 24px 0 44px;
    }

    .section-head {
      margin-bottom: 16px;
    }

    .scrolly-grid {
      grid-template-columns: 1fr;
      gap: 16px;
    }

    .scrolly-fig {
      order: -1;
      position: sticky;
      top: 0;
      z-index: 10;
      background: var(--bone);
      padding-bottom: 8px;
      border-bottom: 1px solid var(--hair);
    }

    .step {
      padding: 16px;
      margin-bottom: 18vh;
    }

    .step h3 {
      font-size: 19px;
    }

    .step p {
      font-size: 15px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .step {
      transition: none;
    }
  }
</style>
