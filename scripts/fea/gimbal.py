"""Stress analysis of RK-1's three printed gimbal parts.

    uv run --group fea python scripts/fea/gimbal.py            # writes results/structure/

Linear elasticity on the CAD solids (hardware/rk1/view/*.stl), printed solid. Load cases are stated
below; they are design cases chosen here, not measurements. Not covered: fatigue, vibration, creep,
heat, layer adhesion beyond the lower allowable, print defects, and crashes.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree
from solver import E_MPA, NU, Part, mesh_stl

REPO = Path(__file__).resolve().parents[2]
VIEW = REPO / "hardware" / "rk1" / "view"
OUT = REPO / "results" / "structure"

# Yield strength of printed PETG, MPa. Along the layers: Prusament PETG V0 data sheet (39). Across the
# layers printed parts are weaker; 25 is an assumption here, to be replaced by a printed test piece.
YIELD_ALONG, YIELD_ACROSS = 39.0, 25.0
THRUST = 19.2  # N, the motor maker's static figure
STALL = 6.8 * 9.81 / 100 / 0.020  # N at the pushrod: servo stall torque (6.8 kg cm) on its 20 mm horn
MASS, LANDING_G = 1.113, 5.0  # a hard landing: 5 g on the whole vehicle
LANDING = MASS * 9.81 * LANDING_G
CORNERS = (45, 135, 225, 315)


def hole(x: np.ndarray, axis: int, centre: tuple[float, float], radius: float, lo: float, hi: float, tol=0.35):
    """Nodes on the wall of a drilled hole along x (0), y (1) or z (2)."""
    a, b = [k for k in range(3) if k != axis]
    r = np.hypot(x[a] - centre[0], x[b] - centre[1])
    return (np.abs(r - radius) < tol) & (x[axis] >= lo) & (x[axis] <= hi)


def carrier_cases(x):
    pins = hole(x, 0, (0, 0), 1.5, 18.9, 30.1) | hole(x, 0, (0, 0), 1.5, -30.1, -18.9)
    screws = np.zeros(x.shape[1], bool)
    for a in CORNERS:
        c = 21.5 * np.array([np.cos(np.radians(a)), np.sin(np.radians(a))])
        screws |= hole(x, 2, tuple(c), 1.75, 42.4, 46.6)
    ear = (np.hypot(x[0] - 46, x[1]) < 3.2) & (x[2] > 46.0)
    return {
        "full thrust": (pins, [(screws, (0, 0, THRUST))]),
        "servo jammed at stall": (pins, [(ear, (0, 0, -STALL))]),
    }


def ring_cases(x):
    trunnions = hole(x, 1, (0, 0), 1.5, 27.9, 40.1) | hole(x, 1, (0, 0), 1.5, -40.1, -27.9)
    bores = hole(x, 0, (0, 0), 3.5, 28.5, 31.9) | hole(x, 0, (0, 0), 3.5, -31.9, -28.5)
    return {"full thrust": (trunnions, [(bores, (0, 0, THRUST))])}


def frame_cases(x):
    rods = np.zeros(x.shape[1], bool)
    out = np.zeros(x.shape[1], bool)
    for a in CORNERS:
        u = np.array([np.cos(np.radians(a)), np.sin(np.radians(a))])
        c = 46 * np.sqrt(2) * u
        rods |= hole(x, 2, tuple(c), 4.05, -7, 7)
        along = x[0] * u[0] + x[1] * u[1]
        across = -x[0] * u[1] + x[1] * u[0]
        out |= (np.abs(np.hypot(across, x[2]) - 4.05) < 0.35) & (along > 69.9) & (along < 90)
    bearings = hole(x, 1, (0, 0), 3.5, 37.9, 41.3) | hole(x, 1, (0, 0), 3.5, -41.3, -37.9)
    # the ledges the servo clamps screw into carry each servo's reaction
    ledge = np.zeros(x.shape[1], bool)
    for cx in (61.0, 75.0):
        ledge |= hole(x, 2, (cx, -29.2), 0.8, -16.1, -11.9)
    return {
        "full thrust": (rods, [(bearings, (0, 0, THRUST))]),
        "hard landing": (out, [(rods, (0, 0, -LANDING))]),
        "servo jammed at stall": (rods, [(ledge, (0, 0, STALL))]),
    }


# load cases, mesh size (mm), and the angle that splits the STL into faces (the frame only meshes with a small one)
PARTS = {"carrier": (carrier_cases, 1.6, 40.0), "ring": (ring_cases, 1.5, 40.0), "frame": (frame_cases, 2.0, 15.0)}


def analyse(name: str, scale: float, stl: Path | None = None) -> tuple[dict, Part, dict]:
    cases, size, angle = PARTS[name]
    part = Part(*mesh_stl(stl or VIEW / f"{name}.stl", size * scale, angle))
    centroids = part.mesh.p[:, part.mesh.t].mean(axis=1).T
    out, fields = {}, {}
    for case, (supports, loads) in cases(part.x).items():
        u = part.solve(supports, loads)
        vm = part.von_mises(u).max(axis=1)
        # Point-like supports and loads make stresses that grow with mesh refinement: judge away from them.
        held = supports.copy()
        for nodes, _ in loads:
            held |= nodes
        away = cKDTree(part.x[:, held].T).query(centroids)[0] > 2.0
        peak = float(np.percentile(vm[away], 99.9))
        worst = centroids[away][np.argmin(np.abs(vm[away] - peak))]
        move = float(np.linalg.norm(u[part.dofs], axis=0).max())
        out[case] = {
            "force_n": round(float(np.linalg.norm(loads[0][1])), 1),
            "peak_stress_mpa": round(peak, 1),
            "peak_at_mm": [round(float(v), 1) for v in worst],
            "max_deflection_mm": round(move, 3),
            "factor_along_layers": round(YIELD_ALONG / peak, 1),
            "factor_across_layers": round(YIELD_ACROSS / peak, 1),
            "elements": int(part.mesh.t.shape[1]),
        }
        fields[case] = vm
    return out, part, fields


def plot(results: list, out: Path) -> None:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from mpl_toolkits.mplot3d.art3d import Poly3DCollection

    cells = [(n, c, p, f[c], r[c]) for n, r, p, f in results for c in r]
    cols = 3
    rows = (len(cells) + cols - 1) // cols
    fig = plt.figure(figsize=(4.2 * cols, 3.8 * rows))
    norm = matplotlib.colors.Normalize(0, YIELD_ACROSS)
    cmap = matplotlib.colormaps["inferno_r"]
    for i, (name, case, part, vm, r) in enumerate(cells):
        ax = fig.add_subplot(rows, cols, i + 1, projection="3d")
        faces = part.mesh.boundary_facets()
        tri = part.mesh.p[:, part.mesh.facets[:, faces]].transpose(2, 1, 0)
        value = vm[part.mesh.f2t[0, faces]]
        ax.add_collection3d(Poly3DCollection(tri, facecolors=cmap(norm(value)), linewidths=0))
        lo, hi = part.mesh.p.min(axis=1), part.mesh.p.max(axis=1)
        mid, half = (lo + hi) / 2, (hi - lo).max() / 2
        ax.set_xlim(mid[0] - half, mid[0] + half)
        ax.set_ylim(mid[1] - half, mid[1] + half)
        ax.set_zlim(mid[2] - half, mid[2] + half)
        ax.view_init(32, -62)
        ax.set_box_aspect((1, 1, 1), zoom=1.45)
        ax.set_axis_off()
        ax.set_title(f"{name}: {case}\n{r['peak_stress_mpa']} MPa, moves {r['max_deflection_mm']} mm", fontsize=10)
    bar = fig.colorbar(matplotlib.cm.ScalarMappable(norm, cmap), ax=fig.axes, shrink=0.5)
    bar.set_label(f"von Mises stress, MPa (scale ends at the {YIELD_ACROSS:.0f} MPa across-layer limit)")
    fig.savefig(out, dpi=120, bbox_inches="tight")
    plt.close(fig)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--scale", type=float, default=1.0, help="multiply every mesh size")
    ap.add_argument("--out", type=Path, default=OUT)
    args = ap.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    results = []
    for name in PARTS:
        r, part, fields = analyse(name, args.scale)
        results.append((name, r, part, fields))
        for case, v in r.items():
            print(name, "|", case, v, flush=True)
    summary = {
        "material": {"E_mpa": E_MPA, "nu": NU, "yield_along_mpa": YIELD_ALONG, "yield_across_mpa": YIELD_ACROSS},
        "parts": {n: r for n, r, _, _ in results},
    }
    (args.out / "summary.json").write_text(json.dumps(summary, indent=1))
    plot(results, args.out / "gimbal.png")


if __name__ == "__main__":
    main()
