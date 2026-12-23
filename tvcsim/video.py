"""Side-by-side video: the same push, flown by PID, LQR and PPO.

    MUJOCO_GL=egl uv run python -m tvcsim.video          # writes media/push_side_by_side.mp4 (and a GIF)

The case is held-out seed 100000 of the nominal scenario with a fixed push added for 0.1 s,
horizontal, 0.3 m above the CoM, at 1.5 s. Top row 1.0 N, bottom row 2.0 N. The 2.0 N push (the
middle of the benchmark's 0.5 to 3 N range) was fixed first; all three controllers lost it, so the
1.0 N row was added afterwards to show a push they can recover from. It is one example; the success
rates in results/test are the evidence, not this video. Real time, fixed camera, 25 frames per second.
Requires ffmpeg on the PATH for the MP4.
"""

from __future__ import annotations

import argparse
import json
import math
import os
import shutil
import subprocess
from pathlib import Path

os.environ.setdefault("MUJOCO_GL", "egl")

import mujoco  # noqa: E402
import numpy as np  # noqa: E402
from PIL import Image, ImageDraw, ImageFont  # noqa: E402

from tvcsim.episode import Flight  # noqa: E402
from tvcsim.evaluate import REPO, make_controller  # noqa: E402
from tvcsim.scenarios import sample  # noqa: E402
from tvcsim.vehicle import load_vehicle  # noqa: E402

FPS = 25
SEED = 100_000
PUSHES_N = (1.0, 2.0)
W, H = 360, 480


def push_case(v, push_n: float):
    case = sample("nominal", SEED, v)
    case.scenario = "push"
    case.push_force = np.array([push_n, 0.0, 0.0])
    return case


def fly(name: str, v, push_n: float) -> tuple[list[np.ndarray], list[float], str]:
    """qpos at every video frame, tilt (deg) at each, and the outcome."""
    c = make_controller(name, v)
    c.reset()
    f = Flight(push_case(v, push_n), v)
    every = int(round(1.0 / (FPS * 1e-3)))
    qpos, tilt = [], []
    while not f.done:
        est, ref = f.observe()
        cmd = c.act(est, ref)
        f.apply(cmd.gimbal, cmd.thrust, est)
        if f.k % every == 0 or f.done:
            qpos.append(f.sim.data.qpos.copy())
            tilt.append(math.degrees(f.sim.tilt))
    r = f.result(name)
    outcome = "landed" if r.success else r.failure
    return qpos, tilt, outcome


def _font(size: int):
    for p in ("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", "/usr/share/fonts/TTF/DejaVuSansMono.ttf"):
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def render(names: list[str], out: Path) -> list[dict]:
    from tvcsim.sim import RocketSim

    v = load_vehicle()
    flights = {(p, n): fly(n, v, p) for p in PUSHES_N for n in names}
    n_frames = max(len(q) for q, _, _ in flights.values()) + FPS
    sim = RocketSim(v)
    renderer = mujoco.Renderer(sim.model, H, W)
    cam = mujoco.MjvCamera()
    cam.type = mujoco.mjtCamera.mjCAMERA_FREE
    cam.distance, cam.elevation, cam.azimuth = 2.8, -6.0, 90.0
    cam.lookat[:] = [0.0, 0.0, 0.65]
    big, small = _font(22), _font(14)
    frames = []
    for i in range(n_frames):
        row = Image.new("RGB", (W * len(names), H * len(PUSHES_N)), "white")
        for (r, push_n), (j, n) in ((rp, jn) for rp in enumerate(PUSHES_N) for jn in enumerate(names)):
            qpos, tilt, outcome = flights[push_n, n]
            k = min(i, len(qpos) - 1)
            sim.data.qpos[:] = qpos[k]
            mujoco.mj_forward(sim.model, sim.data)
            renderer.update_scene(sim.data, cam)
            img = Image.fromarray(renderer.render())
            d = ImageDraw.Draw(img)
            d.text((12, 10), n, fill=(0, 0, 0), font=big)
            d.text(
                (12, 40), f"t {min(i, len(qpos) - 1) / FPS:4.1f} s  tilt {tilt[k]:5.1f} deg", fill=(0, 0, 0), font=small
            )
            pushing = 1.5 <= i / FPS < 1.9
            d.text((12, 60), f"push {push_n:.1f} N at 1.5 s", fill=(200, 0, 0) if pushing else (90, 90, 90), font=small)
            if i >= len(qpos) - 1:
                d.text((12, H - 30), outcome, fill=(0, 110, 0) if outcome == "landed" else (200, 0, 0), font=big)
            row.paste(img, (j * W, r * H))
        frames.append(row)
    renderer.close()

    out.parent.mkdir(parents=True, exist_ok=True)
    if shutil.which("ffmpeg"):
        cmd = [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-f",
            "rawvideo",
            "-pix_fmt",
            "rgb24",
            "-s",
            f"{W * len(names)}x{H * len(PUSHES_N)}",
            "-r",
            str(FPS),
            "-i",
            "-",
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-crf",
            "28",
            "-movflags",
            "+faststart",
            str(out),
        ]
        p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        for fr in frames:
            p.stdin.write(fr.tobytes())
        p.stdin.close()
        p.wait()
    # Poster: the frame at the push (or the first frame), shown before the video plays.
    frames[min(len(frames) - 1, int(1.6 * FPS))].save(out.with_name(out.stem + "_poster.png"))
    gif = out.with_suffix(".gif")
    small_frames = [f.resize((f.width // 2, f.height // 2)).quantize(colors=48) for f in frames[::2]]
    small_frames[0].save(gif, save_all=True, append_images=small_frames[1:], duration=80, loop=0, optimize=True)
    return [
        {
            "push_n": p,
            "controller": n,
            "outcome": flights[p, n][2],
            "max_tilt_deg": round(max(flights[p, n][1]), 1),
            "seconds": round(len(flights[p, n][0]) / FPS, 1),
        }
        for p in PUSHES_N
        for n in names
    ]


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--controllers", nargs="+", default=["PID", "LQR", "PPO"])
    ap.add_argument("--out", type=Path, default=REPO / "media" / "push_side_by_side.mp4")
    args = ap.parse_args()
    rows = render(args.controllers, args.out)
    args.out.with_suffix(".json").write_text(json.dumps({"seed": SEED, "flights": rows}, indent=1))
    for row in rows:
        print(row)
    print(f"wrote {args.out}, {args.out.with_suffix('.gif')} and the poster")


if __name__ == "__main__":
    main()
