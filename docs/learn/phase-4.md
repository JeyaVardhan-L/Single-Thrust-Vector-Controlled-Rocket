# Phase 4: benchmark and presentation

> Written on revision A. The numbers below are that vehicle's; current results are in [results/test](../../results/test/README.md).

Written for a computer-science student new to control theory. Phases 2 and 3 built three controllers. This phase
compares them under one frozen protocol, finds where each breaks, and measures what each costs to run. Most of the
new ideas are statistics: how sure can 200 simulated flights make you?

## 1. A success rate is an estimate (`tvcsim/evaluate.py`)

Each cell of the table is k successes out of n = 200 episodes. The true success rate p of that controller on that
scenario is unknown; k/n estimates it. The textbook interval `p̂ ± 1.96 √(p̂(1 − p̂)/n)` fails exactly where this
benchmark lives: at p̂ = 1 (200/200) it has zero width, which claims certainty we do not have.

The **Wilson score interval** inverts the test instead of the estimate: it is the set of p for which the observed
k would not be surprising at the 5 % level. Solving `(p̂ − p)² = z² p(1 − p)/n` for p gives

```
centre = (p̂ + z²/2n) / (1 + z²/n)
half   = z √(p̂(1 − p̂)/n + z²/4n²) / (1 + z²/n)
```

Worked by hand for 200/200, z = 1.96: z²/n = 0.0192, centre = (1 + 0.0096)/1.0192 = 0.9906, half = 1.96 ·
√(0 + 0.0000240)/1.0192 = 0.0094, so the interval is [0.981, 1.000]. "Never failed in 200 tries" still allows a
true failure rate of up to 1.9 %.

## 2. Paired comparisons (`tvcsim/stats.py`)

Every controller flies the **same** 200 cases per scenario (a case is a seed: the same start, push, wind, noise and
vehicle). So the question "is PPO better than PID on pushes?" is not "do two intervals overlap?" but "on how many
cases did one land and the other not?". Cases both land, or both fail, say nothing about the difference.

With b = cases only A landed and c = cases only B landed, under "no difference" each discordant case is a fair coin,
so b ~ Binomial(b + c, ½). The **exact McNemar test** p-value is `2 · P(X ≤ min(b, c))`. Example: b = 0, c = 6 gives
2 · 0.5⁶ = 0.031.

The size of the difference gets a **paired bootstrap** interval: resample the 200 cases with replacement (the same
case index for both controllers), recompute the difference in success rate, repeat 10 000 times, and take the 2.5th
and 97.5th percentiles.

Fourteen tests (seven scenarios, two classical opponents) at the 5 % level would give about one false "significant"
result by chance even if nothing differed. The **Holm correction** sorts the m p-values and multiplies the i-th
smallest by (m − i + 1), keeping the sequence non-decreasing. It controls the chance of any false claim within a
family of tests. Here the family is the seven scenarios for one pair of controllers.

## 3. Where a controller breaks (`tvcsim/stress.py`)

The benchmark ranges were fixed before training, and PPO was trained on exactly those ranges. A held-out test from
the same ranges therefore measures interpolation. The stress sweeps measure **extrapolation**: one disturbance at a
time is set to fixed levels, beyond the benchmark range, on 50 held-out seeds each, and the first level where the
success rate drops below 50 % is the breaking point.

## 4. What it costs to run (`tvcsim/inference.py`)

PID is a few dozen multiply-adds. LQR is one 3 × 16 matrix times a vector. The PPO policy is an 18-64-64-3 network:
18·64 + 64·64 + 64·3 weights and 64 + 64 + 3 biases (5 571 numbers), two tanh layers. All three are timed on the
same recorded inputs, in Python, one thread.

## 5. Results

```bash
uv run python -m tvcsim.evaluate --split test --controllers PID LQR PPO   # results/test/table.md
uv run python -m tvcsim.stats                                              # results/test/paired.md
uv run python -m tvcsim.stress                                             # results/stress/
uv run python -m tvcsim.inference                                          # results/inference.json
```

The protocol did not change from Phase 2. Rerunning it with PPO added gives byte-identical PID and LQR rows,
which is a cheap check that nothing in the shared code moved.

**Held-out, all seven scenarios (1400 cases each):** PID 1241 landed (88.6 %, interval 86.9 to 90.2), LQR 1159
(82.8 %, 80.7 to 84.7), PPO 948 (67.7 %, 65.2 to 70.1). For a feel of the Wilson interval at this n: the
half-width is about 1.7 to 2.5 points, so differences of 6 and 21 points are far outside the noise.

**Paired, per scenario** (`results/test/paired.md`). Against PID, PPO loses in six of seven scenarios. In wind,
for example, there is 1 case only PPO landed and 122 only PID landed. McNemar gives p ≈ 2 × 10⁻³⁵ (Holm 1.6 × 10⁻³⁴).
The exception is slow servo: 12 cases only PPO landed against 8 only PID landed, p = 0.5, a difference of +2.0
points with interval −2.5 to +6.5. That is "no evidence of a difference", not "equal". Against LQR the push result
is the same kind (6 against 10, p = 0.45 raw, 0.91 Holm).

Notice what the paired view adds. On initial tilt the two intervals for PPO (72.8 to 84.1) and LQR (82.2 to 91.4)
overlap, so an interval-overlap check would say "no clear difference". The paired test still finds one:
29 cases only LQR landed against 12 only PPO landed, Holm p = 0.035. Overlapping intervals do not mean no
difference. Pairing removes the case-to-case variation that both controllers share.

**Breaking points** (`results/stress/summary.json`, 50 held-out seeds per level):

| Disturbance | PID | LQR | PPO |
|---|---|---|---|
| initial tilt | 30° | 30° | 30° |
| steady wind + 1 m/s gusts | 6 m/s | 6 m/s | 2 m/s |
| servo slowdown | ×5 | ×7 | ×5 |
| push | 2 N | 1.5 N | 1.5 N |
| mass error | −30 %, +40 % | none in −40 to +60 % | −20 %, +60 % |

PPO is already at 84 % with gusts alone (0 m/s steady), so wind is where training least prepared it. It is
also the only one that fails at −20 % mass, the edge of the range it trained on: 49 of 50 cases land off target,
the same offset problem as in the benchmark. PID fails differently at −30 % and below: all 50 cases never touch
down before the time limit. LQR lands every case across the whole sweep
(`results/stress/episodes.csv`, column `failure`).

**Cost** (`results/inference.json`): median time per `act()` is 43.5 µs for PID, 29.0 µs for LQR and 40.3 µs for PPO
in NumPy (92.4 µs through PyTorch). That is under 0.5 % of the 10 ms control period. The peak allocation per call
is 1.5 to 3.4 kB, all Python temporaries. PPO's 5571 parameters are 22 kB as float32, which fits in a
microcontroller's RAM. Whether it fits the time budget there is a Phase 5 question.

**The video** (`media/push_side_by_side.mp4`) is one case at two push sizes. The 2 N row was fixed before
rendering. All three lost it, and the 1 N row was then added. Say this when you show it, because a video
picked after looking is an anecdote.

## Map: idea to file

| Idea | File |
|---|---|
| Wilson interval, the success table | `tvcsim/evaluate.py` (`wilson`, `summarise`) |
| Exact McNemar, paired bootstrap, Holm, totals | `tvcsim/stats.py`, `tests/test_stats.py` |
| Breaking points past the benchmark range | `tvcsim/stress.py`, `results/stress/` |
| Time and memory per control step | `tvcsim/inference.py`, `results/inference.json` |
| The side-by-side video | `tvcsim/video.py`, `media/` |
| Simulator checks against hand-derived answers | `tvcsim/validation.py`, `results/validation.png` |
| Data for the results page | `tvcsim/site_data.py`, `web/results.html`, `web/results.js` |

## Three things you are likely to be asked in an interview

1. **"Your intervals overlap. Is there a difference?"** Possibly, yes. The overlap rule is conservative, and with
   paired data it throws away the pairing. Use McNemar on the discordant cases (here initial tilt, PPO against
   LQR: intervals overlap, Holm p = 0.035). Expect a follow-up on why you corrected for multiple tests and which
   family you corrected over.
2. **"The learned controller lost. Was the comparison unfair to it?"** Say what was controlled for and what was
   not. Same inputs, limits, rate and cases. Seeds were selected on tuning data only. But the budget was small
   (10 M steps, three seeds), PPO was not tuned as carefully as PID's gain search, and the reward shapes
   behaviour. The honest claim is "this PPO with this budget", not "RL cannot do this".
3. **"How would you know your test set is not leaking into training?"** The seed ranges are disjoint by
   construction (training draws from [10⁷, 2³¹)), and a test asserts it. Selection used tuning seeds only, and the
   held-out protocol was frozen before any policy existed. The PID and LQR held-out rows are byte-identical between
   Phase 2 and Phase 4.
