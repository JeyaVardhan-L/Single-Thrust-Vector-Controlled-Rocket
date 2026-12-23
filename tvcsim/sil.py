"""Check the C flight controller against the Python one, in three steps.

1. Recorded inputs. A Python PID episode is run and every sensor sample the estimator receives is
   recorded. The C code is fed the same samples and asked for a command at the same instants.
   The commands must agree within TOLERANCE. The bounds come from the actuator resolution, not
   from the differences measured. (A first trial, recorded_check on seed 0 of each scenario, ran
   before they were written down; its worst gimbal difference was 1.2e-5 rad.) One microsecond of
   servo pulse moves the gimbal 0.05 deg (8.7e-4 rad: 10 us per servo degree through the 2:1 gear,
   firmware/lib/tvc_core/mixers.h). One count of the 12-bit ESC output (0.61 us) is about 0.010 N
   per motor near hover, on the assumed thrust curve in firmware/lib/tvc_c/tvc_board.c. A
   difference ten times smaller than either cannot change what the hardware does.
2. Software in the loop. The C code runs as the estimator and controller of complete simulated
   episodes on the frozen held-out seeds (docs/evaluation.md), and its outcomes are compared with
   the Python PID rows already in results/test/episodes.csv. Float rounding differs, so an
   episode close to a failure limit may land on the other side; each such episode is listed.
3. Supervisor in the loop. The same episodes again, with every command passing through the C
   safety supervisor (firmware/lib/tvc_c/tvc_safety.c). Counts how often it cuts the motors, why,
   and whether it ever does so in an episode the controller would have landed (a false trip).

    python -m tvcsim.sil            # writes results/sil/
"""

from __future__ import annotations

import csv
import json
import os
from concurrent.futures import ProcessPoolExecutor
from dataclasses import asdict
from pathlib import Path

import numpy as np

from tvcsim.cport import CLoop, lib, run_episode_c
from tvcsim.episode import ROLL_DAMPING, Flight
from tvcsim.estimator import Estimator
from tvcsim.evaluate import make_controller
from tvcsim.scenarios import SCENARIOS, sample
from tvcsim.vehicle import load_vehicle

REPO = Path(__file__).resolve().parents[1]
OUT = REPO / "results" / "sil"
HELD_OUT = range(100_000, 100_200)
RECORDED_SEEDS = range(100_000, 100_010)
TOLERANCE = {"gimbal_rad": 1e-4, "thrust_n": 1e-3, "diff_n": 1e-3, "tilt_est_rad": 1e-4, "pos_est_m": 1e-4}
COMPARED = ("max_tilt_deg", "hold_tilt_rms_deg", "hold_pos_rms", "landing_error", "touchdown_vz", "gimbal_rms_deg")


class _Recorder(Estimator):
    def __init__(self, *args: float) -> None:
        self.log: list[tuple] = []
        self.args = args
        super().__init__(*args)

    def reset(self, **kw) -> None:  # type: ignore[override]
        super().reset(**kw)
        self.log.append(("reset", kw))

    def update_imu(self, gyro: np.ndarray, accel: np.ndarray) -> None:
        self.log.append(("imu", gyro.copy(), accel.copy()))
        super().update_imu(gyro, accel)

    def update_position(self, pos_meas: np.ndarray) -> None:
        self.log.append(("fix", pos_meas.copy()))
        super().update_position(pos_meas)


def recorded_check(scenario: str, seed: int, vehicle=None) -> dict[str, float]:
    """Worst per-step difference between C and Python over one Python PID episode."""
    v = vehicle or load_vehicle()
    pid = make_controller("PID", v)
    pid.reset()
    holder: dict[str, _Recorder] = {}

    def make(*args: float) -> _Recorder:
        holder["e"] = _Recorder(*args)
        return holder["e"]

    flight = Flight(sample(scenario, seed, v), v, make_estimator=make)
    steps = []
    while not flight.done:
        est, ref = flight.observe()
        cmd = pid.act(est, ref)
        steps.append((len(holder["e"].log), est, ref, cmd))
        flight.apply(cmd.gimbal, cmd.thrust, est)

    rec = holder["e"]
    c = CLoop(v).make_estimator(*rec.args)
    worst = dict.fromkeys(TOLERANCE, 0.0)
    i = 0
    for n, est, ref, cmd in steps:
        for entry in rec.log[i:n]:
            if entry[0] == "reset":
                c.reset(**entry[1])
            elif entry[0] == "imu":
                c.update_imu(entry[1], entry[2])
            else:
                c.update_position(entry[1])
        i = n
        ce = c.estimate()
        cc = c.act(ce, ref)
        diff_py = -ROLL_DAMPING * est.rate[2]
        for key, d in (
            ("gimbal_rad", np.abs(cc.gimbal - cmd.gimbal).max()),
            ("thrust_n", abs(cc.thrust - cmd.thrust)),
            ("diff_n", abs(c.last_diff - diff_py)),
            ("tilt_est_rad", np.abs(ce.tilt - est.tilt).max()),
            ("pos_est_m", np.abs(ce.pos - est.pos).max()),
        ):
            worst[key] = max(worst[key], float(d))
    return {"scenario": scenario, "seed": seed, "steps": len(steps), **worst}


def _sil_row(job: tuple[str, int, bool]) -> dict:
    scenario, seed, safety = job
    v = load_vehicle()
    loop = CLoop(v, safety=safety)
    row = asdict(run_episode_c(sample(scenario, seed, v), v, loop))
    row.pop("trace")
    if safety:
        aborts = [e for e in loop.supervisor.events if e["mode"] == "ABORT"]
        row["abort_t"] = aborts[0]["t"] if aborts else float("nan")
        row["abort_faults"] = "+".join(aborts[0]["faults"]) if aborts else ""
    return row


def supervisor_summary(sup_rows: list[dict], c_rows: list[dict]) -> dict:
    landed = {(r["scenario"], r["seed"]): r["success"] for r in c_rows}
    trips = [r for r in sup_rows if r["abort_faults"]]
    by_fault: dict[str, int] = {}
    for r in trips:
        by_fault[r["abort_faults"]] = by_fault.get(r["abort_faults"], 0) + 1
    false_trips = [
        {"scenario": r["scenario"], "seed": r["seed"], "faults": r["abort_faults"], "t": r["abort_t"]}
        for r in trips
        if landed[(r["scenario"], r["seed"])]
    ]
    return {
        "episodes": len(sup_rows),
        "trips": len(trips),
        "by_fault": by_fault,
        "by_scenario": {sc: sum(r["scenario"] == sc for r in trips) for sc in SCENARIOS},
        "false_trips": false_trips,
        "landed_without": sum(landed.values()),
        "landed_with": sum(r["success"] for r in sup_rows),
    }


def _python_rows() -> dict[tuple[str, int], dict]:
    with open(REPO / "results" / "test" / "episodes.csv") as fh:
        return {(r["scenario"], int(r["seed"])): r for r in csv.DictReader(fh) if r["controller"] == "PID"}


def compare(c_rows: list[dict], py: dict[tuple[str, int], dict]) -> dict:
    per_scenario, flips, metric_diffs = {}, [], {m: [] for m in COMPARED}
    for sc in SCENARIOS:
        rows = [r for r in c_rows if r["scenario"] == sc]
        ok_c = sum(r["success"] for r in rows)
        ok_py = sum(py[(sc, r["seed"])]["success"] == "True" for r in rows)
        per_scenario[sc] = {"n": len(rows), "success_python": ok_py, "success_c": ok_c}
        for r in rows:
            p = py[(sc, r["seed"])]
            if r["success"] != (p["success"] == "True"):
                flips.append(
                    {
                        "scenario": sc,
                        "seed": r["seed"],
                        "python": p["failure"] or "success",
                        "c": r["failure"] or "success",
                        "max_tilt_python": float(p["max_tilt_deg"]),
                        "max_tilt_c": r["max_tilt_deg"],
                    }
                )
            for m in COMPARED:
                a, b = float(r[m]), float(p[m])
                if np.isfinite(a) and np.isfinite(b):
                    metric_diffs[m].append(abs(a - b))
    return {
        "per_scenario": per_scenario,
        "episodes": len(c_rows),
        "same_outcome": len(c_rows) - len(flips),
        "flips": flips,
        "metric_abs_diff": {
            m: {"median": float(np.median(d)), "p99": float(np.percentile(d, 99)), "max": float(np.max(d))}
            for m, d in metric_diffs.items()
        },
    }


def plot(recorded: list[dict], summary: dict, out: Path) -> None:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    from tvcsim.evaluate import CONTROLLER_COLORS

    fig, (a1, a2) = plt.subplots(1, 2, figsize=(11, 4.2))
    keys = [
        ("gimbal_rad", "gimbal (rad)"),
        ("thrust_n", "thrust (N)"),
        ("tilt_est_rad", "tilt estimate (rad)"),
        ("pos_est_m", "position estimate (m)"),
    ]
    for i, (k, _) in enumerate(keys):
        vals = [r[k] for r in recorded]
        a1.scatter(
            np.full(len(vals), i) + np.linspace(-0.15, 0.15, len(vals)),
            vals,
            s=14,
            color="#2a78d6",
            label="worst step, one episode" if i == 0 else None,
            zorder=3,
        )
        a1.hlines(TOLERANCE[k], i - 0.35, i + 0.35, color="#c0392b", lw=2, label="tolerance" if i == 0 else None)
    a1.set_yscale("log")
    a1.set_xticks(range(len(keys)), [lab for _, lab in keys], fontsize=8)
    a1.set_ylabel("|C - Python|")
    a1.set_title(f"Recorded inputs: {len(recorded)} episodes, every control step", fontsize=10)
    a1.set_ylim(top=3e-2)
    a1.legend(fontsize=8, loc="upper left", ncols=2)
    a1.grid(axis="y", alpha=0.3)

    per = summary["per_scenario"]
    x = np.arange(len(per))
    n = np.array([per[s]["n"] for s in per])
    py = np.array([per[s]["success_python"] for s in per]) / n * 100
    cc = np.array([per[s]["success_c"] for s in per]) / n * 100
    a2.bar(x - 0.2, py, 0.38, color=CONTROLLER_COLORS["PID"], label="PID, Python")
    a2.bar(x + 0.2, cc, 0.38, color="#7f7f7f", label="PID, C port")
    a2.set_xticks(x, list(per), rotation=30, ha="right", fontsize=8)
    a2.set_ylabel("success (%)")
    a2.set_ylim(0, 105)
    a2.set_title(
        f"Closed loop, held-out seeds: {summary['same_outcome']}/{summary['episodes']} same outcome", fontsize=10
    )
    a2.legend(fontsize=8, loc="lower left")
    a2.grid(axis="y", alpha=0.3)
    fig.tight_layout()
    fig.savefig(out, dpi=130)
    plt.close(fig)


def write_readme(recorded: list[dict], summary: dict) -> str:
    worst = {k: max(r[k] for r in recorded) for k in TOLERANCE}
    lines = [
        "# C port of the PID controller: agreement with Python",
        "",
        "Generated by `python -m tvcsim.sil`. Controller choice: docs/controller-choice.md.",
        "",
        f"## Recorded inputs ({len(recorded)} episodes, every control step)",
        "",
        "| Quantity | Worst difference | Tolerance | Within |",
        "|---|---|---|---|",
    ]
    for k, tol in TOLERANCE.items():
        lines.append(f"| {k} | {worst[k]:.2e} | {tol:.0e} | {'yes' if worst[k] <= tol else 'NO'} |")
    lines += [
        "",
        "Tolerances come from the actuator resolution (see the docstring of tvcsim/sil.py).",
        "",
        f"## Software in the loop ({summary['episodes']} held-out episodes)",
        "",
        f"Same outcome as the Python PID in {summary['same_outcome']} of {summary['episodes']} episodes.",
        "",
        "| Scenario | n | Python success | C success |",
        "|---|---|---|---|",
    ]
    for sc, d in summary["per_scenario"].items():
        lines.append(f"| {sc} | {d['n']} | {d['success_python']} | {d['success_c']} |")
    lines += [
        "",
        "Absolute difference per episode, over episodes where both values exist:",
        "",
        "| Metric | median | 99th percentile | max |",
        "|---|---|---|---|",
    ]
    for m, d in summary["metric_abs_diff"].items():
        lines.append(f"| {m} | {d['median']:.2e} | {d['p99']:.2e} | {d['max']:.2e} |")
    if summary["flips"]:
        lines += ["", "Episodes with a different outcome:", ""]
        lines += ["| Scenario | Seed | Python | C | Max tilt Python | Max tilt C |", "|---|---|---|---|---|---|"]
        for f in summary["flips"]:
            lines.append(
                f"| {f['scenario']} | {f['seed']} | {f['python']} | {f['c']} | "
                f"{f['max_tilt_python']:.2f} | {f['max_tilt_c']:.2f} |"
            )
    sup = summary["supervisor"]
    lines += [
        "",
        f"## Safety supervisor in the loop ({sup['episodes']} held-out episodes)",
        "",
        f"The supervisor cut the motors in {sup['trips']} episodes. In {len(sup['false_trips'])} of them the "
        "controller "
        "would have landed without it (false trips).",
        f"Landed: {sup['landed_without']} without the supervisor, {sup['landed_with']} with it.",
        "",
        "| Cause of the cut | Episodes |",
        "|---|---|",
    ]
    lines += [f"| {k} | {n} |" for k, n in sorted(sup["by_fault"].items())]
    lines += ["", "| Scenario | Cuts |", "|---|---|"]
    lines += [f"| {sc} | {n} |" for sc, n in sup["by_scenario"].items()]
    return "\n".join(lines) + "\n"


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    v = load_vehicle()
    recorded = [recorded_check(sc, s, v) for sc in SCENARIOS for s in RECORDED_SEEDS]
    workers = max(1, (os.cpu_count() or 4) - 2)
    jobs = [(sc, s, False) for sc in SCENARIOS for s in HELD_OUT]
    with ProcessPoolExecutor(workers) as ex:
        c_rows = list(ex.map(_sil_row, jobs, chunksize=8))
        sup_rows = list(ex.map(_sil_row, [(sc, s, True) for sc, s, _ in jobs], chunksize=8))
    summary = compare(c_rows, _python_rows())
    summary["supervisor"] = supervisor_summary(sup_rows, c_rows)
    passed = all(r[k] <= TOLERANCE[k] for r in recorded for k in TOLERANCE)
    (OUT / "summary.json").write_text(
        json.dumps(
            {
                "tolerance": TOLERANCE,
                "recorded_seeds": list(RECORDED_SEEDS),
                "held_out_seeds": [HELD_OUT[0], HELD_OUT[-1]],
                "recorded_within_tolerance": passed,
                "recorded": recorded,
                "closed_loop": summary,
                "state_bytes": {"tvc_ctrl": int(lib().tvc_ctrl_size()), "tvc_safety": int(lib().tvc_safety_size())},
            },
            indent=1,
        )
    )
    with open(OUT / "episodes_c.csv", "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(c_rows[0]))
        w.writeheader()
        w.writerows(c_rows)
    with open(OUT / "episodes_c_supervised.csv", "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(sup_rows[0]))
        w.writeheader()
        w.writerows(sup_rows)
    (OUT / "README.md").write_text(write_readme(recorded, summary))
    plot(recorded, summary, OUT / "agreement.png")
    print((OUT / "README.md").read_text())


if __name__ == "__main__":
    main()
