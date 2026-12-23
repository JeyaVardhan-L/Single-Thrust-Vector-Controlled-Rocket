"""Mass, centre of mass and inertia of RK-1 from the parts list and the CAD heights.

Masses come from `hardware/bom/rocket.json` (catalogue values). Heights and radii come from
`src/data/spec.js` and `docs/phase2-rocket/01-design.md`. Where the CAD does not fix a
position (wiring, fasteners, ESCs on the motor tube) the placement below is an assumption and
is marked as such. Each item is broken into point masses so that long parts (rods, legs) and
rings contribute their own inertia.

Frame: z up from the ground plane, origin on the vehicle axis. Units: kg, m.

Run `uv run python -m tvcsim.mass_properties` to print the result.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

import numpy as np

REPO = Path(__file__).resolve().parents[1]
BOM_PATH = REPO / "hardware" / "bom" / "rocket.json"

MM = 1e-3


def _segment(p0: tuple[float, float, float], p1: tuple[float, float, float], n: int = 20) -> np.ndarray:
    t = (np.arange(n) + 0.5) / n
    return np.outer(1 - t, p0) + np.outer(t, p1)


def _ring(radius: float, z: float, n: int = 24) -> np.ndarray:
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    return np.column_stack([radius * np.cos(a), radius * np.sin(a), np.full(n, z)])


def _square_plate(side: float, z: float, n: int = 6) -> np.ndarray:
    s = (np.arange(n) + 0.5) / n * side - side / 2
    x, y = np.meshgrid(s, s)
    return np.column_stack([x.ravel(), y.ravel(), np.full(x.size, z)])


def _box(dx: float, dy: float, dz: float, zc: float, n: int = 4) -> np.ndarray:
    sx = (np.arange(n) + 0.5) / n * dx - dx / 2
    sy = (np.arange(n) + 0.5) / n * dy - dy / 2
    sz = (np.arange(n) + 0.5) / n * dz - dz / 2 + zc
    x, y, z = np.meshgrid(sx, sy, sz)
    return np.column_stack([x.ravel(), y.ravel(), z.ravel()])


def _point(z: float, r: float = 0.0) -> np.ndarray:
    return np.array([[r, 0.0, z]])


def _four(points_fn) -> np.ndarray:
    """Four copies of a part at 45, 135, 225, 315 deg (rods and legs sit on the diagonals)."""
    out = []
    for k in range(4):
        a = np.pi / 4 + k * np.pi / 2
        out.append(points_fn(np.cos(a), np.sin(a)))
    return np.vstack(out)


# Geometry from src/data/spec.js (mm).
GIMBAL_Z = 150
ROD_R = 47 * np.sqrt(2)  # rods at (+-47, +-47)
ROD_Z = (135, 535)
LANDING_Z, BATTERY_Z, PCB_Z, TELEMETRY_Z = 238, 322, 406, 490
LEG_HINGE = (94, 238)
FOOT = (255, 0)
MOTOR_A_Z, MOTOR_B_Z = 112, 68  # docs/phase2-rocket/01-design.md section 3
PROP_A_Z, PROP_B_Z = 98, 84
GUARD_R = 123


def _placement() -> dict[str, tuple[np.ndarray, str]]:
    """Point cloud (mm) covering every unit of each BOM item, and how the position is known.

    The item's total mass (qty x unit mass) is spread evenly over its points.
    """
    mid_leg = ((LEG_HINGE[0] + FOOT[0]) / 2, (LEG_HINGE[1] + FOOT[1]) / 2)
    return {
        "R-01": (
            _four(lambda c, s: _segment((ROD_R * c, ROD_R * s, ROD_Z[0]), (ROD_R * c, ROD_R * s, ROD_Z[1]))),
            "from CAD",
        ),
        "R-02": (np.vstack([_square_plate(110, z) for z in (BATTERY_Z, PCB_Z, TELEMETRY_Z)]), "from CAD"),
        "R-03": (_square_plate(94, LANDING_Z), "from CAD"),
        "R-04": (
            _four(
                lambda c, s: _segment(
                    (LEG_HINGE[0] * c, LEG_HINGE[0] * s, LEG_HINGE[1]), (FOOT[0] * c, FOOT[0] * s, FOOT[1])
                )
            ),
            "from CAD",
        ),
        "R-05": (
            _four(lambda c, s: _segment((30 * c, 30 * s, GIMBAL_Z), (mid_leg[0] * c, mid_leg[0] * s, mid_leg[1]))),
            "assumed (brace end points)",
        ),
        "G-01": (_ring(25, GIMBAL_Z), "from CAD"),
        "G-02": (_point(GIMBAL_Z, 30), "from CAD"),
        "G-03": (_point(GIMBAL_Z + 10, 40), "assumed (servo bracket height)"),
        "G-04": (_point(GIMBAL_Z, 22), "from CAD"),
        "G-05": (_point(GIMBAL_Z + 20, 30), "assumed"),
        "M-01": (np.vstack([_point(MOTOR_A_Z), _point(MOTOR_B_Z)]), "from CAD"),
        "M-02": (
            np.vstack(
                [_segment((-114, 0, PROP_A_Z), (114, 0, PROP_A_Z)), _segment((0, -114, PROP_B_Z), (0, 114, PROP_B_Z))]
            ),
            "from CAD",
        ),
        "M-04": (_point(130, 20), "assumed (ESCs on the motor tube)"),
        "M-05": (
            np.vstack([_segment((0, 0, 50), (0, 0, 130), 8), _ring(GUARD_R, 90, 8)]),
            "assumed (half tube, half guard ring)",
        ),
        "M-06": (_point(130, 20), "assumed"),
        "E-01": (_box(75, 35, 45, BATTERY_Z + 2 + 22.5), "from CAD (plate) + assumed pack size"),
        "E-02": (_box(55, 30, 15, BATTERY_Z + 2 + 45 + 7.5), "assumed"),
        "E-03": (_point(PCB_Z + 8, 30), "assumed"),
        "E-04": (_point(PCB_Z + 8, 30), "assumed"),
        "E-05": (_point(PCB_Z + 8, 30), "assumed"),
        "E-06": (_segment((0, 0, GIMBAL_Z), (0, 0, PCB_Z), 10), "assumed (spread along the stack)"),
        "A-01": (_point(PCB_Z + 6), "from CAD"),
        "A-02": (_point(PCB_Z + 6), "from CAD"),
        "A-03": (_point(PCB_Z + 6), "from CAD"),
        "A-04": (_point(TELEMETRY_Z + 6), "from CAD"),
        "A-05": (_point(TELEMETRY_Z + 6), "from CAD"),
        "A-06": (_point(TELEMETRY_Z + 6), "from CAD"),
        "A-07": (_point(PCB_Z + 6), "from CAD"),
        "H-01": (_segment((0, 0, GIMBAL_Z), (0, 0, TELEMETRY_Z), 10), "assumed (spread along the stack)"),
    }


@dataclass(frozen=True)
class MassProperties:
    mass: float  # kg
    com_z: float  # m above the ground plane
    inertia_lateral: float  # kg m^2 about a horizontal axis through the CoM (pitch and yaw)
    inertia_axial: float  # kg m^2 about the vehicle axis (roll)
    unplaced_items: tuple[str, ...]


def compute(bom_path: Path = BOM_PATH) -> MassProperties:
    items = json.loads(bom_path.read_text())["items"]
    place = _placement()
    pts_all, m_all, unplaced = [], [], []
    for it in items:
        if not it["onboard"]:
            continue
        if it["id"] not in place:
            unplaced.append(it["id"])
            continue
        pts = place[it["id"]][0]
        unit_mass = it["mass_g"] * 1e-3
        total = unit_mass * it["qty"]
        pts_all.append(pts * MM)
        m_all.append(np.full(len(pts), total / len(pts)))
    p = np.vstack(pts_all)
    m = np.concatenate(m_all)
    mass = float(m.sum())
    com = (m[:, None] * p).sum(axis=0) / mass
    r = p - com
    i_xx = float((m * (r[:, 1] ** 2 + r[:, 2] ** 2)).sum())
    i_yy = float((m * (r[:, 0] ** 2 + r[:, 2] ** 2)).sum())
    i_zz = float((m * (r[:, 0] ** 2 + r[:, 1] ** 2)).sum())
    return MassProperties(mass, float(com[2]), 0.5 * (i_xx + i_yy), i_zz, tuple(unplaced))


def bom_onboard_mass(bom_path: Path = BOM_PATH) -> float:
    items = json.loads(bom_path.read_text())["items"]
    return sum(i["mass_g"] * i["qty"] for i in items if i["onboard"]) * 1e-3


def main() -> None:
    mp = compute()
    print(f"mass            {mp.mass:.4f} kg (BOM on-board sum {bom_onboard_mass():.4f} kg)")
    print(f"CoM height      {mp.com_z * 1e3:.1f} mm above ground (gimbal pivot at {GIMBAL_Z} mm)")
    print(f"pivot to CoM    {mp.com_z * 1e3 - GIMBAL_Z:.1f} mm")
    print(f"I lateral       {mp.inertia_lateral:.5f} kg m^2 (pitch, yaw)")
    print(f"I axial         {mp.inertia_axial:.5f} kg m^2 (roll)")
    if mp.unplaced_items:
        print("unplaced items: " + ", ".join(mp.unplaced_items))


if __name__ == "__main__":
    main()
