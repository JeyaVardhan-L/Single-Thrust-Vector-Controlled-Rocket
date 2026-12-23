"""Render the uncontrolled RK-1 lifting off and tipping over.

Scenario: on the ground, gimbal centred and held there (no controller), thrust stepped to 1.08 x
weight. The gimbal has a 0.5 deg trim error about body y (assumed; one servo spline tooth through
the 2:1 gear is ~0.6 deg, so an uncalibrated build is at least this far off). In free flight the
attitude has no natural restoring torque, so the small constant torque from the trim error turns
into a growing tilt, the thrust vector leans, and the vehicle slides off and falls.

    MUJOCO_GL=egl uv run python -m tvcsim.demo            # writes media/uncontrolled.gif
"""

from __future__ import annotations

import argparse
import math
import os
from pathlib import Path

os.environ.setdefault("MUJOCO_GL", "egl")

import mujoco  # noqa: E402
import numpy as np  # noqa: E402
from PIL import Image, ImageDraw  # noqa: E402

from tvcsim.sim import RocketSim  # noqa: E402
from tvcsim.vehicle import load_vehicle  # noqa: E402

REPO = Path(__file__).resolve().parents[1]
TRIM_ERROR = math.radians(0.5)
THRUST_FACTOR = 1.08


def run(duration: float = 7.0, fps: int = 25, width: int = 400, height: int = 300):
    v = load_vehicle()
    sim = RocketSim(v, gimbal_offset=(0.0, TRIM_ERROR), seed=0)
    renderer = mujoco.Renderer(sim.model, height, width)
    cam = mujoco.MjvCamera()
    cam.type = mujoco.mjtCamera.mjCAMERA_FREE
    cam.distance, cam.elevation, cam.azimuth = 3.5, -10.0, 90.0
    frames, log = [], []
    n = int(duration * fps)
    for k in range(n):
        sim.step((0.0, 0.0), THRUST_FACTOR * v.weight, duration=1.0 / fps)
        # Follow the vehicle, aiming a little below it so the ground stays in view.
        target = sim.pos.copy()
        target[2] = max(0.3, 0.7 * target[2])
        cam.lookat[:] = target
        renderer.update_scene(sim.data, cam)
        img = Image.fromarray(renderer.render())
        draw = ImageDraw.Draw(img)
        draw.text((8, 8), f"t = {sim.time:4.2f} s   tilt = {math.degrees(sim.tilt):5.1f} deg", fill=(0, 0, 0))
        draw.text((8, 22), f"height = {sim.pos[2]:4.2f} m   no controller", fill=(0, 0, 0))
        frames.append(img.quantize(colors=64, method=Image.Quantize.MEDIANCUT))
        log.append((sim.time, math.degrees(sim.tilt), *sim.pos))
        if k > fps and sim.pos[2] < 0.2 and math.degrees(sim.tilt) > 60:
            # Lying on the ground: hold the last frame for half a second and stop.
            frames.extend([frames[-1]] * (fps // 2))
            break
    renderer.close()
    return frames, np.array(log)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--out", type=Path, default=REPO / "media" / "uncontrolled.gif")
    args = ap.parse_args()
    frames, log = run()
    args.out.parent.mkdir(parents=True, exist_ok=True)
    frames[0].save(args.out, save_all=True, append_images=frames[1:], duration=40, loop=0, optimize=True)
    peak = log[:, 4].max()
    print(f"wrote {args.out} ({args.out.stat().st_size / 1e3:.0f} kB, {len(frames)} frames)")
    print(f"peak height {peak:.2f} m, final tilt {log[-1, 1]:.0f} deg at t = {log[-1, 0]:.2f} s")


if __name__ == "__main__":
    main()
