"""Mass, centre of mass and inertia of RK-1, as computed from the CAD solids.

`npm run cad` writes them to `hardware/rk1/parts.json`: every part's mass (catalogue, datasheet,
printed volume or assumed) spread over its solid. This module converts them to the simulator's
frame (z up from the ground plane, SI units).

Run `uv run python -m tvcsim.mass_properties` to print the result.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
CAD_PATH = REPO / "hardware" / "rk1" / "parts.json"


@dataclass(frozen=True)
class MassProperties:
    mass: float  # kg
    com_z: float  # m above the ground plane
    pivot_z: float  # m above the ground plane
    inertia_lateral: float  # kg m^2 about a horizontal axis through the CoM (mean of pitch and yaw)
    inertia_axial: float  # kg m^2 about the vehicle axis (roll)


def compute(path: Path = CAD_PATH) -> MassProperties:
    n = json.loads(path.read_text())["numbers"]
    pivot = n["pivot_height_mm"] * 1e-3
    ix, iy, iz = n["inertia_kgm2"]
    return MassProperties(n["mass_kg"], pivot + n["com_mm"][2] * 1e-3, pivot, 0.5 * (ix + iy), iz)


def main() -> None:
    mp = compute()
    print(f"mass            {mp.mass:.4f} kg")
    print(f"CoM height      {mp.com_z * 1e3:.1f} mm above ground (gimbal pivot at {mp.pivot_z * 1e3:.0f} mm)")
    print(f"pivot to CoM    {(mp.com_z - mp.pivot_z) * 1e3:.1f} mm")
    print(f"I lateral       {mp.inertia_lateral:.5f} kg m^2 (pitch, yaw)")
    print(f"I axial         {mp.inertia_axial:.5f} kg m^2 (roll)")


if __name__ == "__main__":
    main()
