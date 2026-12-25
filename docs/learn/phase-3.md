# Phase 3: a learned controller

> Written on revision A. The numbers below are that vehicle's; current results are in [results/test](../../results/test/README.md).

Written for a computer-science student new to control theory. Phase 2 built PID and LQR and a frozen test. This
phase trains a neural-network controller with reinforcement learning (PPO) on the same simulator, under the same
rules, so Phase 4 can compare all three fairly.

## 1. The controller as a policy

A controller is a function from what it knows to what it commands. Reinforcement learning (RL) calls it a
**policy**, `a = π(o)`, and learns it by trial and error instead of deriving it.

The loop is a **Markov decision process**: at each 10 ms control step the policy sees an observation `o_t`, picks
an action `a_t`, the simulator advances, and the policy receives a reward `r_t`. Training maximises the expected
**return**, the discounted sum `G_t = r_t + γ r_{t+1} + γ² r_{t+2} + …`.

`γ = 0.995` here. A reward k steps ahead is weighted `γ^k`, so the "horizon" is about `1 / (1 − γ) = 200` steps,
2 s: long enough to see a crash coming from a bad lean, short enough that credit for an action is not smeared over
the whole 9 s flight.

## 2. Same inputs, same limits (`tvcsim/rl/env.py`)

The comparison is only fair if the policy gets nothing PID and LQR do not get. So the environment does not have
its own physics loop. Phase 2's episode loop was split into a steppable class, `Flight` (`tvcsim/episode.py`), and
**both** the classical controllers and the environment drive it. After the split, rerunning all 2800 held-out
PID/LQR episodes gave a byte-identical `episodes.csv`, and `tests/test_rl_env.py` checks that an environment
rollout and `run_episode` produce the same flight for the same case and policy.

Observation (18 numbers), all computed from the **estimator's output** and the reference, never the true state:

| Part | Why |
|---|---|
| position and velocity error, in the heading frame | the gimbal acts in the body frame, and yaw drifts (no magnetometer), so world-frame errors are rotated by the estimated yaw, exactly as the PID does |
| tilt about body x and y, body rates | the attitude the inner loops of PID/LQR use |
| reference vertical velocity | tells the policy whether it is holding (0) or descending (−0.25 m/s) |
| integral of position error (clipped) | an MLP has no memory. PID and LQR remove steady errors (trim error, wrong mass) with integrators; this gives the policy the same information |
| previous action | lets it learn smooth commands |

Action: three numbers in [−1, 1], mapped to the same limits as the classical controllers: gimbal angle
`a · 6.5°` per axis, and thrust `hover + a · (26 N − hover)`, clipped to [0, 26] N.

`gymnasium.utils.env_checker.check_env` passes (`tests/test_rl_env.py`).

## 3. The reward, and how a policy could cheat it (`tvcsim/rl/reward.py`)

RL optimises exactly what you write, not what you meant. Each term:

```
r = dt · (1 − cost)
cost = 1.0·min(|e_p|, 2) + 0.3·min(|e_v|, 2) + 2.0·min(tilt², 0.3) + 0.05·min(|ω_xy|², 4) + 0.1·|Δa|²
```

plus one terminal reward: +10 for a landing inside every limit (minus 2× touchdown speeds and landing error),
−5 for a touchdown that breaks a limit, −20 for no touchdown by 14 s, and −75 for touching the ground during the
hold. Training episodes also stop, with the same −75, when the tilt passes 30° (the success limit) or the vehicle is more
than 3 m from the reference. These stops exist only in training; evaluation uses the frozen rules.

The tests in `tests/test_reward.py` build the return a policy would collect from hand-made trajectories and check
that each shortcut loses:

1. **Hover forever** for the survival bonus: the reference descends, the position cost grows, and the timeout costs
   30 more than a landing.
2. **Never land** because a bad landing scores worse than hovering on: the timeout (−20) is worse than any
   touchdown under about 3 m/s.
3. **Crash on purpose** to stop paying costs: every cost term is capped, so the worst possible rest of an episode
   costs (4.6 − 1) × 14 s = 50.4, plus the 20 timeout; a crash costs 75.
4. **Drop to the ground** to end early: −75 in the hold, a −5 hard landing instead of +10 later.
5. **Chatter the gimbal**: free in the tracking cost, so the action-change term charges for it.
6. **Lag behind the descent** to stretch the survival bonus: allowed, but the test shows it gains under 5 % of
   the landing bonus.

### What did not work: three rewards before this one

Both were found with pilot runs (domain randomisation, seed 0), stopped once the failure was clear.

1. **Clipped at zero.** `r = dt · max(0, 1 − cost)`, uncapped costs, crash penalty 10. The idea was "a surviving
   step is never worth less than nothing, so crashing never pays". By 2 million steps the policy stayed upright and
   survived to 14 s, but drifted 6 to 11 m away and hovered there, with zero landings. Beyond about 1 m of error
   every step was worth exactly zero, so the gradient that should pull it back was zero too.
2. **Capped linear costs, crash −60.** Linear costs keep the pull back as strong at 1.8 m as at 0.5 m, and the cap
   lets a crash penalty of 60 exceed the worst possible total cost. By 2.3 million steps: the same failure, now
   drifting 30 to 40 m. Beyond the 2 m cap the position cost is flat again.

3. **A 3 m out-of-bounds stop, timeout −5.** Now the policy held position and descended (at 4 M steps it touched
   down every time, but sliding sideways at about 0.9 m/s). By 6 M steps it landed in 0.55 % of training episodes
   and the episodes were getting longer: a touchdown that broke a limit scored below −5, so once soft landings were
   hard to find, hovering until the 14 s limit was the better bet. The timeout is now −20 and the crash −75.

The lesson is the same each time. The policy first learns the easy, high-value skill (not falling over), then
settles on whatever the reward ranks next, whether or not that is the task. Anything that makes "far away" and
"slightly less far away" score the same leaves it nowhere to go; anything that makes "do not try" score better than
"try and fail" teaches it not to try.

## 4. PPO in one page (`tvcsim/rl/train.py`, Stable-Baselines3)

**Policy gradient.** Make good actions more likely: `∇J = E[∇ log π(a|o) · A(o, a)]`, where the **advantage**
`A` says how much better the action was than the policy's average from that state. A second network, the value
function `V(o)`, estimates the average.

**GAE.** The advantage is estimated from the rollout as an exponentially weighted sum of one-step errors
`δ_t = r_t + γ V(o_{t+1}) − V(o_t)`, with weight `λ = 0.95`: `A_t = Σ (γλ)^k δ_{t+k}`. λ trades bias (small λ trusts
the value network) against variance (large λ trusts the noisy returns).

**The clip.** Plain policy gradient can take a step so large the policy collapses. PPO maximises

```
L = E[ min( ρ A, clip(ρ, 1 − ε, 1 + ε) A ) ],   ρ = π_new(a|o) / π_old(a|o),   ε = 0.2
```

If an update would change an action's probability by more than 20 % in the helpful direction, the gain stops
counting, so each batch of experience moves the policy only a little. That lets PPO reuse each batch for 10 epochs
safely.

**Settings** (all in `tvcsim/config/ppo.toml`): 10 parallel environments × 1024 steps = 10 240 steps per update,
minibatch 1024, two tanh layers of 64 units for both networks, initial action noise std 0.37 (with std 1 the
untrained policy flicks the gimbal across its whole range every 10 ms and crashes at once).

## 5. Domain randomisation

A policy trained on one exact vehicle learns that vehicle. **Domain randomisation** trains it on many: here each
training episode draws one of the seven benchmark scenarios at random. Trained from scratch on all seven, a pilot run
had not learned to land after 6 M steps, so the randomised runs start from the same-seed nominal policy and train
4 M steps more on all seven scenarios (a curriculum, "first nominal, then randomised"). The scenarios are tilted
starts, pushes, wind, sensor noise, a slow servo and mass error; case seeds are drawn far from the tuning (0–99) and
test (100000–100199) seeds. The comparison "with" versus "without" (nominal only) is made on the tuning seeds; the
held-out seeds are not touched in this phase. The randomised policies have had 4 M more steps of training than the
nominal ones, which the comparison has to keep in mind.

Note that the randomisation ranges are the benchmark's own ranges. That is fair (PID and LQR were tuned on the same
distribution of cases), but it means the held-out test checks generalisation to new cases from the same
distribution, not to new kinds of disturbance. Phase 4's stress sweeps test the second.

## 6. Training budget from measured throughput

`uv run python -m tvcsim.rl.bench` (`results/ppo/throughput.json`): one environment runs at 1359 steps/s; ten
subprocess environments at 3284 steps/s; training with PPO updates at about 2030 steps/s.

Plan from those numbers: about 2000 steps/s means 6 M steps in about 50 minutes on 10 cores. Six runs (three seeds
× two conditions, the randomised ones 4 M steps each) is about 4.5 hours, which fits; five seeds per condition (about 7.5 hours)
was more than the time available. Every run has a 60-minute time limit and a checkpoint every 1 M steps. The measured run times are
in each run's `meta.json`. Nominal seed 2 ran slower (1559 steps/s, the laptop was also rendering) and was stopped
by the time limit at 5.6 M steps.

A trap found on the way: NumPy's BLAS starts one thread per core in every process. With 11 processes each doing
tiny 3 × 3 matrix products, the threads fought over the cores and training ran at about 300 steps/s. One thread per
process (set before NumPy loads, at the top of `train.py`) fixed it.

## 7. Results on the tuning seeds (`results/ppo/summary.md`)

```bash
uv run python -m tvcsim.evaluate --split tune --controllers PID LQR PPO-nominal-s0 PPO-nominal-s1 PPO-nominal-s2 \
    PPO-dr-s0 PPO-dr-s1 PPO-dr-s2 --out results/ppo/tune
uv run python -m tvcsim.rl.select    # results/ppo/selected.json
uv run python -m tvcsim.rl.report    # results/ppo/summary.md and the failure figures
uv run python -m tvcsim.rl.curves    # results/ppo/learning_curves.png
```

![Learning curves of all six runs](../../results/ppo/learning_curves.png)

**Learning curves.** The three nominal-only seeds land nothing until 1.5, 2.0 and 2.7 M steps (seeds 1, 0, 2), then
reach 90 % of training episodes landed 0.4 to 1.7 M steps later (`results/ppo/<condition>/seed<k>/curve.csv`).
Once the policy holds position, following the descending reference ends in a landing, so the jump is steep. Seed 1 learned first, briefly collapsed at 2 M, and recovered. Randomised training
starts from those policies at 60 to 70 % of (randomised) training episodes landed and does not climb; seed 2 drops
to 20 % at 1.2 M steps and recovers to about 55 %. PPO is not monotone: later is not always better, and only the
final policy of each run is evaluated (no checkpoint picking).

**Success over all seven scenarios, 700 tuning episodes each:**

| | nominal-only runs | randomised runs | PID | LQR |
|---|---|---|---|---|
| all scenarios | 57.6, 58.9, 61.9 % | 59.6, 64.3, 65.3 % | 89.7 % | 83.9 % |

- Every PPO run lands all 100 nominal cases, as PID and LQR do.
- Under disturbance PPO is clearly worse than both classical controllers on these seeds. The gap is largest for wind
  (18 to 35 % against PID's 89 %) and initial tilt.
- With randomisation it is better than without on average (+3.6 points overall; +9 on sensor noise, +7 on initial
  tilt, +7 on wind), but the seed-to-seed spread (for example 32 to 70 % on initial tilt) is as large as the effect,
  and the randomised runs also had 4 M more steps.
- Selected for Phase 4 by the rule fixed in `tvcsim/rl/select.py`: **PPO-dr-s1** (457 of 700).

**How the selected policy fails** (`results/ppo/summary.md`, figures `results/ppo/failure_*.png`):

- **Landing off target** is the most common failure (22 to 28 cases each for initial tilt, wind, sensor noise and mass
  error). In the example below (mass error, seed 9) it drifts 0.5 m in the first two seconds, holds that
  offset and lands there. PID's integrator
  removes such offsets; the policy has the same integral in its observation but has not learned to use it as
  strongly.
- **Pushes:** it tips over in 44 of 100 cases, against 33 tilt failures for PID.
- **Wind:** besides landing off target and sideways, 19 of 100 never touch down before 14 s. The policy holds against
  the wind but does not descend.

![PID and PPO on the same mass-error case](../../admin/assets/img/reva-ppo-mass-error.png)

## Map: idea to file

| Idea | File |
|---|---|
| One episode loop for every controller | `tvcsim/episode.py` (`Flight`, `run_episode`) |
| Gymnasium environment, observation, action mapping | `tvcsim/rl/env.py` |
| Reward and its cheats | `tvcsim/rl/reward.py`, `tests/test_reward.py` |
| Env equals benchmark, check_env, NumPy policy equals SB3 | `tests/test_rl_env.py` |
| Training from one config | `tvcsim/config/ppo.toml`, `tvcsim/rl/train.py` |
| Throughput benchmark | `tvcsim/rl/bench.py`, `results/ppo/throughput.json` |
| Policy as a Controller (NumPy, no PyTorch) | `tvcsim/rl/policy.py` |
| Picking the benchmark policy (tuning seeds only) | `tvcsim/rl/select.py`, `results/ppo/selected.json` |
| Learning curves, tuning-seed summary, failure cases | `tvcsim/rl/curves.py`, `tvcsim/rl/report.py`, `results/ppo/` |

## Three things you are likely to be asked in an interview

1. **"Why did your RL policy not just learn the task?"** Because it optimises the reward, not the task. Three pilot
   runs found three loopholes: drifting away where the reward was flat, and hovering until the time limit when not
   trying scored better than failing. Each one is now a test. Expect to be asked how you would detect reward hacking:
   watch outcomes (landed, timeout, crash), not just the return.
2. **"How did you make the comparison fair?"** Same estimator outputs, same limits, same 100 Hz rate, same roll
   damper, same episode code (`Flight`), and a test proving the environment rollout equals the benchmark episode.
   Training and selection use only tuning seeds; the held-out seeds were fixed before any policy existed.
3. **"What does PPO's clip do, and why use it?"** It limits how far one batch can move the policy: the probability
   ratio of an action is clipped to [0.8, 1.2] in the objective, so an update cannot gain by moving further. That
   makes it safe to reuse each batch for several epochs, which matters when simulation is the bottleneck
   (here about 2000 steps/s).
