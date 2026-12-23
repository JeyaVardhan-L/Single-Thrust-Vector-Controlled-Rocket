"""The Gymnasium environment is the benchmark episode, seen step by step."""

import numpy as np
import pytest
from gymnasium.utils.env_checker import check_env

from tvcsim.episode import run_episode
from tvcsim.rl.env import OBS_DIM, TvcEnv, action_to_command
from tvcsim.rl.policy import NumpyPolicy, PpoController
from tvcsim.scenarios import SCENARIOS, sample
from tvcsim.vehicle import load_vehicle

V = load_vehicle()


def _small_policy(seed: int) -> NumpyPolicy:
    rng = np.random.default_rng(seed)
    sizes = [OBS_DIM, 16, 16, 3]
    return NumpyPolicy(
        [(rng.normal(0, 0.3, (b, a)), rng.normal(0, 0.1, b)) for a, b in zip(sizes[:-1], sizes[1:], strict=True)]
    )


@pytest.mark.filterwarnings("ignore::UserWarning")
def test_passes_gymnasium_check_env():
    check_env(TvcEnv(SCENARIOS), skip_render_check=True)


def test_action_limits_match_the_classical_controllers():
    g, t = action_to_command(np.array([1.0, -1.0, 1.0]), V)
    assert np.allclose(g, [V.gimbal_limit, -V.gimbal_limit]) and t == pytest.approx(V.thrust_max)
    g, t = action_to_command(np.array([5.0, 0.0, -1.0]), V)
    assert g[0] == pytest.approx(V.gimbal_limit) and t == 0.0
    assert action_to_command(np.zeros(3), V)[1] == pytest.approx(V.hover_thrust)


@pytest.mark.parametrize("scenario", ["nominal", "push"])
def test_env_rollout_equals_benchmark_episode(scenario):
    """Same case, same policy: the env and run_episode produce the same flight."""
    policy = _small_policy(3)
    env = TvcEnv((scenario,), train_tilt_limit=np.pi, train_pos_limit=np.inf)
    obs, _ = env.reset(seed=0, options={"scenario": scenario, "case_seed": 11})
    steps, done = 0, False
    while not done:
        obs, _, done, _, _ = env.step(policy(obs))
        steps += 1
    result = run_episode(PpoController(V, policy), sample(scenario, 11, V), V)
    assert env.flight.sim.time == pytest.approx(result.duration)
    assert np.degrees(env.flight.max_tilt) == pytest.approx(result.max_tilt_deg)
    assert steps == len(env.flight.log_t)


def test_numpy_policy_matches_sb3_deterministic_action():
    from stable_baselines3 import PPO

    model = PPO("MlpPolicy", TvcEnv(), policy_kwargs=dict(net_arch=[32, 32]), seed=0, device="cpu", n_steps=64)
    # Give the action head non-trivial weights so the clip at +-1 is exercised.
    for p in model.policy.action_net.parameters():
        p.data.normal_(0, 1.0)
    np_policy = NumpyPolicy.from_sb3(model)
    obs = np.random.default_rng(0).normal(0, 1, (50, OBS_DIM)).astype(np.float32)
    sb3, _ = model.predict(obs, deterministic=True)
    ours = np.array([np_policy(o) for o in obs])
    assert np.abs(ours).max() == pytest.approx(1.0)
    assert np.allclose(sb3, ours, atol=1e-5)


def test_training_never_draws_test_or_tuning_seeds():
    env = TvcEnv(SCENARIOS)
    seeds = [env.reset(seed=s)[1]["case_seed"] for s in range(200)]
    assert min(seeds) >= 10_000_000
