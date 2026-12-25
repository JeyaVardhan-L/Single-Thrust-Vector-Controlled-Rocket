"""Side-by-side video: the same push, flown by PID, LQR and PPO.

    MUJOCO_GL=egl uv run python -m tvcsim.video          # writes media/push_side_by_side.mp4 (and a GIF)

The case is held-out seed 100000 of the nominal scenario with a fixed push added for 0.1 s,
horizontal, 0.3 m above the CoM, at 1.5 s. Top row 1.0 N, bottom row 2.0 N. The 2.0 N push (the
middle of the benchmark's 0.5 to 3 N range) was fixed first; all three controllers lost it, so the
1.0 N row was added afterwards to show a push they can recover from. It is one example; the success
rates in results/test are the evidence, not this video. Real time, fixed camera, 25 frames per second.
The ring on the ground is the 0.5 m landing limit. The struts joining the legs to the body are drawn for the
picture only; the physics model is one rigid body.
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

from tvcsim.episode import HOLD_END, MAX_LANDING_ERROR, Flight  # noqa: E402
from tvcsim.evaluate import REPO, make_controller  # noqa: E402
from tvcsim.model import LEG_HINGE, PLATES, STACK  # noqa: E402
from tvcsim.scenarios import sample  # noqa: E402
from tvcsim.vehicle import load_vehicle  # noqa: E402

FPS = 25
SEED = 100_000
PUSH_T = 1.5  # s, when the scenario pushes
OUT_OF_VIEW = 1.4  # m sideways from the spot at which the vehicle leaves the picture
RIGHT = 1  # world +x points right on screen with the camera at azimuth 90
PUSHES_N = (1.0, 2.0)
W, H = 480, 440
HEADER = 64  # px above the panels, naming the three controllers
ABOUT = {"PID": "hand-designed loops", "LQR": "optimal linear gains", "PPO": "trained neural network"}
GREEN, RED, AMBER, INK = (22, 128, 61), (196, 40, 40), (176, 98, 0), (20, 24, 32)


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


def _landing_ring(scene) -> None:
    """Draw the landing limit (MAX_LANDING_ERROR) as a ring of short bars on the ground."""
    n = 48
    for k in range(n):
        a, b = (2 * math.pi * (k + f) / n for f in (0.0, 0.7))
        ends = [np.array([MAX_LANDING_ERROR * math.cos(t), MAX_LANDING_ERROR * math.sin(t), 0.004]) for t in (a, b)]
        geom = scene.geoms[scene.ngeom]
        mujoco.mjv_initGeom(
            geom, mujoco.mjtGeom.mjGEOM_CAPSULE, np.zeros(3), np.zeros(3), np.eye(3).ravel(), [0.1, 0.55, 0.25, 1.0]
        )
        mujoco.mjv_connector(geom, mujoco.mjtGeom.mjGEOM_CAPSULE, 0.012, ends[0], ends[1])
        scene.ngeom += 1


def _leg_struts(scene, data, zc: float) -> None:
    """Join each leg's knee to the airframe. Picture only: the physics model is one rigid body without these."""
    rot = data.qpos[3:7]
    mat = np.zeros(9)
    mujoco.mju_quat2Mat(mat, rot)
    mat = mat.reshape(3, 3)
    radius, height = LEG_HINGE
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        knee = np.array([radius * math.cos(a), radius * math.sin(a), height - zc])
        for z in (STACK[0], PLATES[1]):
            ends = [data.qpos[:3] + mat @ p for p in (knee, np.array([0.0, 0.0, z - zc]))]
            geom = scene.geoms[scene.ngeom]
            mujoco.mjv_initGeom(
                geom,
                mujoco.mjtGeom.mjGEOM_CAPSULE,
                np.zeros(3),
                np.zeros(3),
                np.eye(3).ravel(),
                [0.15, 0.15, 0.15, 1.0],
            )
            mujoco.mjv_connector(geom, mujoco.mjtGeom.mjGEOM_CAPSULE, 0.004, *ends)
            scene.ngeom += 1


def _status(t: float, over: bool, outcome: str) -> tuple[str, tuple[int, int, int]]:
    if over:
        return ("LANDED", GREEN) if outcome == "landed" else (f"FAILED: {outcome}", RED)
    if t < PUSH_T:
        return "hovering", INK
    if t < PUSH_T + 0.4:
        return "PUSHED", AMBER
    return ("recovering", INK) if t < HOLD_END else ("landing", INK)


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
    cam.distance, cam.elevation, cam.azimuth = 3.1, -12.0, 90.0
    cam.lookat[:] = [0.0, 0.0, 0.55]
    big, mid, small = _font(26), _font(18), _font(15)
    frames = []
    for i in range(n_frames):
        row = Image.new("RGB", (W * len(names), HEADER + H * len(PUSHES_N)), "white")
        head = ImageDraw.Draw(row)
        for j, n in enumerate(names):
            head.text((j * W + 16, 8), n, fill=INK, font=big)
            head.text((j * W + 16, 40), ABOUT.get(n, ""), fill=(90, 96, 110), font=small)
        for (r, push_n), (j, n) in ((rp, jn) for rp in enumerate(PUSHES_N) for jn in enumerate(names)):
            qpos, tilt, outcome = flights[push_n, n]
            k = min(i, len(qpos) - 1)
            sim.data.qpos[:] = qpos[k]
            mujoco.mj_forward(sim.model, sim.data)
            renderer.update_scene(sim.data, cam)
            _landing_ring(renderer.scene)
            _leg_struts(renderer.scene, sim.data, v.com_height)
            img = Image.fromarray(renderer.render())
            d = ImageDraw.Draw(img)
            d.text((16, 12), f"push {push_n:.1f} N", fill=INK, font=mid)
            x, y = sim.data.qpos[0], sim.data.qpos[1]
            d.text((16, 38), f"tilt {tilt[k]:2.0f} deg   {math.hypot(x, y):.1f} m from the spot", fill=INK, font=small)
            if abs(x) > OUT_OF_VIEW:
                side = "right" if x * RIGHT > 0 else "left"
                d.text((16, H // 2), f"out of view to the {side}", fill=RED, font=mid)
            word, colour = _status(i / FPS, i >= len(qpos) - 1, outcome)
            d.text((16, H - 34), word, fill=colour, font=mid)
            d.line([(0, 0), (W, 0)], fill=(120, 128, 140), width=2)
            d.line([(0, 0), (0, H)], fill=(120, 128, 140), width=2)
            row.paste(img, (j * W, HEADER + r * H))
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
            f"{W * len(names)}x{HEADER + H * len(PUSHES_N)}",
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
    small_frames = [f.resize((f.width * 2 // 3, f.height * 2 // 3)).quantize(colors=128) for f in frames[::2]]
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
