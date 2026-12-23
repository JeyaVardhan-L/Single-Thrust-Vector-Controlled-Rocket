"""Time each controller's act() on CPU and count what it has to store.

    uv run python -m tvcsim.inference      # writes results/inference.json

Inputs are the estimates and references recorded from one nominal episode flown by PID, replayed
to every controller, so all three are timed on the same inputs. One thread, after a warm-up.
Memory is the peak Python allocation during one act() call (tracemalloc), plus the stored parameters.
Times are Python on this laptop, an upper bound on cost and a fair ranking, not the cost on the
flight computer (Phase 5 ports the chosen controller to C).
"""

from __future__ import annotations

import json
import os
import platform
import time
import tracemalloc

os.environ.setdefault("OMP_NUM_THREADS", "1")

import numpy as np  # noqa: E402

from tvcsim.episode import Flight  # noqa: E402
from tvcsim.evaluate import REPO, make_controller  # noqa: E402
from tvcsim.scenarios import sample  # noqa: E402
from tvcsim.vehicle import load_vehicle  # noqa: E402

REPEATS = 5


def record_inputs(v):
    pid = make_controller("PID", v)
    pid.reset()
    f, inputs = Flight(sample("nominal", 100_000, v), v), []
    while not f.done:
        est, ref = f.observe()
        inputs.append((est, ref))
        cmd = pid.act(est, ref)
        f.apply(cmd.gimbal, cmd.thrust, est)
    return inputs


def time_controller(c, inputs) -> dict:
    per_call = []
    for _ in range(REPEATS):
        c.reset()
        t0 = time.perf_counter()
        for est, ref in inputs:
            c.act(est, ref)
        per_call.append((time.perf_counter() - t0) / len(inputs))
    c.reset()
    tracemalloc.start()
    peak = 0
    for est, ref in inputs[:200]:
        tracemalloc.reset_peak()
        base = tracemalloc.get_traced_memory()[0]
        c.act(est, ref)
        peak = max(peak, tracemalloc.get_traced_memory()[1] - base)
    tracemalloc.stop()
    return {
        "median_us": round(1e6 * float(np.median(per_call)), 1),
        "calls": len(inputs) * REPEATS,
        "peak_alloc_per_call_bytes": int(peak),
    }


def stored_numbers(name: str, c) -> dict:
    if name == "PID":
        n = len(c.g.__dict__)
        return {"parameters": n, "note": f"{n} gains and limits; integrators and a thrust model as state"}
    if name == "LQR":
        return {
            "parameters": int(c.k.size),
            "note": f"gain matrix K {c.k.shape[0]}x{c.k.shape[1]}; actuator models and integrators as state",
        }
    layers = c.policy.layers
    n = int(sum(w.size + b.size for w, b in layers))
    return {
        "parameters": n,
        "bytes_float32": 4 * n,
        "note": "MLP " + "-".join(str(w.shape[1]) for w, _ in layers) + f"-{layers[-1][0].shape[0]}, tanh; "
        "position integral and previous action as state",
    }


def main() -> None:
    v = load_vehicle()
    inputs = record_inputs(v)
    out = {"cpu": platform.processor() or platform.machine(), "python": platform.python_version(), "controllers": {}}
    for name in ("PID", "LQR", "PPO"):
        c = make_controller(name, v)
        time_controller(c, inputs[:50])
        out["controllers"][name] = time_controller(c, inputs) | stored_numbers(name, c)

    # The same PPO actor through PyTorch (as SB3 runs it), for comparison with the NumPy copy.
    import torch
    from stable_baselines3 import PPO

    from tvcsim.evaluate import PPO_DIR

    torch.set_num_threads(1)
    sel = json.loads((PPO_DIR / "selected.json").read_text())
    model = PPO.load(PPO_DIR / sel["condition"] / f"seed{sel['seed']}" / "model.zip", device="cpu")
    obs = np.zeros((1, model.observation_space.shape[0]), np.float32)
    for _ in range(50):
        model.predict(obs, deterministic=True)
    t0 = time.perf_counter()
    for _ in range(2000):
        model.predict(obs, deterministic=True)
    out["ppo_torch_predict_us"] = round(1e6 * (time.perf_counter() - t0) / 2000, 1)
    out["control_period_us"] = 1e6 / v.control_rate
    (REPO / "results" / "inference.json").write_text(json.dumps(out, indent=1))
    print(json.dumps(out, indent=1))


if __name__ == "__main__":
    main()
