"""Vehicle parameters loaded from a labelled TOML file (see tvcsim/config/rk1.toml)."""

from __future__ import annotations

import tomllib
from dataclasses import dataclass, fields, replace
from pathlib import Path

DEFAULT_CONFIG = Path(__file__).with_name("config") / "rk1.toml"
LABELS = {"measured", "from CAD", "datasheet", "assumed"}
GRAVITY = 9.81  # m/s^2, the value MuJoCo uses by default


@dataclass(frozen=True)
class Vehicle:
    mass: float
    com_height: float
    gimbal_pivot_height: float
    inertia_lateral: float
    inertia_axial: float
    thrust_max: float
    thrust_time_constant: float
    roll_torque_per_thrust: float
    gimbal_limit: float
    gimbal_rate_limit: float
    gimbal_time_constant: float
    control_rate: float
    imu_rate: float
    gyro_noise_density: float
    accel_noise_density: float
    gyro_bias_max: float
    sensor_delay: float
    drag_area_lateral: float
    drag_area_axial: float
    air_density: float
    center_of_pressure_offset: float
    foot_radius: float

    @property
    def lever_arm(self) -> float:
        """Distance from the gimbal pivot up to the CoM, m."""
        return self.com_height - self.gimbal_pivot_height

    @property
    def weight(self) -> float:
        return self.mass * GRAVITY

    @property
    def thrust_to_weight(self) -> float:
        return self.thrust_max / self.weight

    @property
    def hover_thrust(self) -> float:
        return self.weight

    def with_changes(self, **kw: float) -> Vehicle:
        return replace(self, **kw)


def load_labelled(path: Path = DEFAULT_CONFIG) -> dict[str, dict]:
    """Raw entries with value, unit, label and source. Raises if a label is missing or unknown."""
    data = tomllib.loads(Path(path).read_text())
    for name, entry in data.items():
        for key in ("value", "unit", "label", "source"):
            if key not in entry:
                raise ValueError(f"{name}: missing '{key}'")
        if entry["label"] not in LABELS:
            raise ValueError(f"{name}: label '{entry['label']}' not in {sorted(LABELS)}")
    return data


def load_vehicle(path: Path = DEFAULT_CONFIG) -> Vehicle:
    data = load_labelled(path)
    names = {f.name for f in fields(Vehicle)}
    missing = names - data.keys()
    extra = data.keys() - names
    if missing or extra:
        raise ValueError(f"config mismatch: missing {sorted(missing)}, unknown {sorted(extra)}")
    return Vehicle(**{n: float(data[n]["value"]) for n in names})
