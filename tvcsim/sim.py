"""RK-1 rigid-body simulation in MuJoCo with gimbal, motor, drag and wind models.

Frames (see docs/conventions.md): world z up; body z along the nose, origin at the CoM. The thrust
acts at the gimbal pivot, a lever arm L below the CoM on the body axis. Gimbal angle d = (dx, dy)
rotates the thrust direction about body x then body y:

    thrust_dir_body = (sin dy cos dx, -sin dx, cos dy cos dx)

Because the pivot is below the CoM, a positive gimbal angle about a body axis gives a negative
torque about that axis (e.g. dy > 0 pushes the pivot toward +x and pitches the nose toward -x).
A single thrust vector through the body axis cannot make torque about that axis; roll is
controlled by differential thrust of the contra-rotating pair (torque = k_q * dT).
"""

from __future__ import annotations

from dataclasses import dataclass, field

import mujoco
import numpy as np

from tvcsim.actuators import Gimbal, Thrust
from tvcsim.model import build_mjcf
from tvcsim.vehicle import Vehicle


def thrust_direction(gimbal: np.ndarray) -> np.ndarray:
    dx, dy = gimbal
    return np.array([np.sin(dy) * np.cos(dx), -np.sin(dx), np.cos(dy) * np.cos(dx)])


@dataclass
class Wind:
    """Steady wind plus a gust from a first-order Gauss-Markov process (per world axis, m/s)."""

    steady: np.ndarray = field(default_factory=lambda: np.zeros(3))
    gust_std: float = 0.0
    gust_time_constant: float = 1.0
    gust: np.ndarray = field(default_factory=lambda: np.zeros(3))

    def reset(self, rng: np.random.Generator) -> None:
        self.gust = rng.normal(0.0, self.gust_std, 3) if self.gust_std > 0 else np.zeros(3)
        self.gust[2] *= 0.3  # vertical gusts are weaker near the ground

    def step(self, dt: float, rng: np.random.Generator) -> np.ndarray:
        if self.gust_std > 0:
            a = np.exp(-dt / self.gust_time_constant)
            noise = rng.normal(0.0, self.gust_std * np.sqrt(1 - a * a), 3)
            noise[2] *= 0.3
            self.gust = a * self.gust + noise
        return np.asarray(self.steady, dtype=float) + self.gust


class RocketSim:
    def __init__(
        self,
        vehicle: Vehicle,
        physics_dt: float = 1e-3,
        drag: bool = True,
        wind: Wind | None = None,
        gimbal_offset=(0.0, 0.0),
        seed: int = 0,
        integrator: str = "RK4",
    ):
        self.v = vehicle
        self.dt = physics_dt
        self.drag = drag
        self.wind = wind if wind is not None else Wind()
        self.rng = np.random.default_rng(seed)
        self.model = mujoco.MjModel.from_xml_string(build_mjcf(vehicle, physics_dt, integrator))
        self.data = mujoco.MjData(self.model)
        self.body = self.model.body("rocket").id
        self.gimbal = Gimbal(
            vehicle.gimbal_time_constant, vehicle.gimbal_rate_limit, vehicle.gimbal_limit, gimbal_offset
        )
        self.thrust = Thrust(vehicle.thrust_time_constant, vehicle.thrust_max)
        self.r_pivot = np.array([0.0, 0.0, -vehicle.lever_arm])
        self.r_cop = np.array([0.0, 0.0, vehicle.center_of_pressure_offset])
        self._ext: tuple[np.ndarray, np.ndarray, float] | None = None
        self.gimbal_actual = np.zeros(2)
        self.reset()

    def reset(
        self,
        pos=None,
        quat=(1.0, 0.0, 0.0, 0.0),
        vel=(0.0, 0.0, 0.0),
        angvel_body=(0.0, 0.0, 0.0),
        thrust: float = 0.0,
        gimbal=(0.0, 0.0),
    ) -> None:
        mujoco.mj_resetData(self.model, self.data)
        if pos is None:
            pos = (0.0, 0.0, self.v.com_height)
        q = np.asarray(quat, dtype=float)
        self.data.qpos[:3] = pos
        self.data.qpos[3:7] = q / np.linalg.norm(q)
        self.data.qvel[:3] = vel
        self.data.qvel[3:6] = angvel_body
        self.gimbal.reset(gimbal)
        self.gimbal_actual = self.gimbal.angle + self.gimbal.offset
        self.thrust.reset(thrust)
        self.wind.reset(self.rng)
        self._ext = None
        mujoco.mj_forward(self.model, self.data)

    @property
    def time(self) -> float:
        return float(self.data.time)

    @property
    def pos(self) -> np.ndarray:
        return self.data.qpos[:3].copy()

    @property
    def quat(self) -> np.ndarray:
        return self.data.qpos[3:7].copy()

    @property
    def vel(self) -> np.ndarray:
        """CoM velocity in the world frame."""
        return self.data.qvel[:3].copy()

    @property
    def angvel_body(self) -> np.ndarray:
        return self.data.qvel[3:6].copy()

    @property
    def rotation(self) -> np.ndarray:
        """Body-to-world rotation matrix."""
        return self.data.xmat[self.body].reshape(3, 3).copy()

    @property
    def tilt(self) -> float:
        """Angle between the nose and world up, rad."""
        return float(np.arccos(np.clip(self.rotation[2, 2], -1.0, 1.0)))

    def push(self, force_world, torque_world=(0.0, 0.0, 0.0), duration: float = 0.05) -> None:
        """Apply a constant external force at the CoM (and torque) for `duration` seconds from now."""
        self._ext = (np.asarray(force_world, float), np.asarray(torque_world, float), self.time + duration)

    def _apply_forces(self, thrust_total: float, thrust_diff: float, gimbal: np.ndarray) -> None:
        d = self.data
        d.qfrc_applied[:] = 0.0
        rot = self.rotation
        com = d.xipos[self.body]
        f_thrust = rot @ (thrust_total * thrust_direction(gimbal))
        mujoco.mj_applyFT(self.model, d, f_thrust, np.zeros(3), com + rot @ self.r_pivot, self.body, d.qfrc_applied)
        roll_torque = rot @ np.array([0.0, 0.0, self.v.roll_torque_per_thrust * thrust_diff])
        mujoco.mj_applyFT(self.model, d, np.zeros(3), roll_torque, com, self.body, d.qfrc_applied)
        wind = self.wind.step(self.dt, self.rng)
        if self.drag:
            v_rel_b = rot.T @ (d.qvel[:3] - wind)
            speed = np.linalg.norm(v_rel_b)
            cda = np.array([self.v.drag_area_lateral, self.v.drag_area_lateral, self.v.drag_area_axial])
            f_drag_b = -0.5 * self.v.air_density * cda * speed * v_rel_b
            mujoco.mj_applyFT(
                self.model, d, rot @ f_drag_b, np.zeros(3), com + rot @ self.r_cop, self.body, d.qfrc_applied
            )
        if self._ext is not None:
            f, t, t_end = self._ext
            if self.time < t_end:
                mujoco.mj_applyFT(self.model, d, f, t, com, self.body, d.qfrc_applied)
            else:
                self._ext = None

    def step(self, gimbal_cmd, thrust_cmd: float, diff_cmd: float = 0.0, duration: float | None = None) -> None:
        """Hold the commands for `duration` seconds (default: one physics step)."""
        n = 1 if duration is None else max(1, int(round(duration / self.dt)))
        for _ in range(n):
            # Forces use the actuator state at the middle of the step (mean of start and end), which
            # makes the actuator-to-body coupling second-order accurate in the timestep.
            g0, t0, d0 = self.gimbal_actual, self.thrust.total, self.thrust.diff
            self.gimbal_actual = self.gimbal.step(gimbal_cmd, self.dt)
            total, diff = self.thrust.step(thrust_cmd, diff_cmd, self.dt)
            g_mid = 0.5 * (g0 + self.gimbal_actual)
            self._apply_forces(0.5 * (t0 + total), 0.5 * (d0 + diff), g_mid)
            mujoco.mj_step(self.model, self.data)
