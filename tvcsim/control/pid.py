"""Cascaded PID: position -> tilt -> body rate -> gimbal angle, and altitude -> thrust.

Loops, outer to inner (each inner loop several times faster than the one around it):

1. Position (world x, y): PID on position error with velocity feedback gives a desired horizontal
   acceleration, turned into a desired tilt (small angles: a = g * tilt), limited to max_tilt.
2. Tilt (body x, y): P on tilt error gives a desired body rate, limited to max_rate.
3. Rate (body x, y): PI on rate error gives a desired angular acceleration. The gimbal angle that
   produces it is delta = -alpha * I / (T L) (sign: docs/conventions.md); dividing by the expected
   thrust T schedules the gain with thrust, as the firmware does with throttle.
4. Altitude: PID on height error with velocity feedback gives a vertical acceleration; thrust is
   m (g + a_z) / cos(tilt).

Anti-windup: every integrator is clamped, and stops integrating while its loop's output is
saturated in the direction that would grow it (conditional integration).
"""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np

from tvcsim.control.base import Command, Reference
from tvcsim.estimator import Estimate
from tvcsim.vehicle import GRAVITY, Vehicle


@dataclass
class PidGains:
    pos_kp: float = 1.2
    pos_ki: float = 0.2
    pos_kd: float = 1.8
    alt_kp: float = 4.0
    alt_ki: float = 1.0
    alt_kd: float = 3.0
    att_kp: float = 4.0
    rate_kp: float = 12.0
    rate_ki: float = 2.0
    max_tilt: float = np.radians(15.0)
    max_rate: float = 2.0
    pos_i_max: float = 1.0  # m/s^2 of acceleration from the integrator
    alt_i_max: float = 2.0
    rate_i_max: float = 3.0  # rad/s^2

    def scaled(self, **factors: float) -> PidGains:
        g = PidGains(**self.__dict__)
        for k, f in factors.items():
            setattr(g, k, getattr(g, k) * f)
        return g


@dataclass
class _State:
    pos_i: np.ndarray = field(default_factory=lambda: np.zeros(2))
    alt_i: float = 0.0
    rate_i: np.ndarray = field(default_factory=lambda: np.zeros(2))
    thrust_model: float = 0.0


def _windup_ok(output_saturated: np.ndarray, error: np.ndarray, output: np.ndarray) -> np.ndarray:
    """Integrate unless saturated and the error would push further into saturation."""
    return ~(output_saturated & (np.sign(error) == np.sign(output)))


class CascadedPid:
    name = "PID"

    def __init__(self, vehicle: Vehicle, gains: PidGains | None = None):
        # The controller is designed with the nominal vehicle; scenarios may change the real one.
        self.v = vehicle
        self.g = gains or PidGains()
        self.dt = 1.0 / vehicle.control_rate
        self.s = _State()
        self.reset()

    def reset(self) -> None:
        self.s = _State(thrust_model=self.v.hover_thrust)

    def act(self, est: Estimate, ref: Reference) -> Command:
        g, v, s, dt = self.g, self.v, self.s, self.dt
        # Position loop in the world frame, rotated into the heading frame.
        e_pos = ref.pos[:2] - est.pos[:2]
        e_vel = ref.vel[:2] - est.vel[:2]
        a_w = g.pos_kp * e_pos + g.pos_kd * e_vel + s.pos_i
        c, sn = np.cos(est.yaw), np.sin(est.yaw)
        a_h = np.array([c * a_w[0] + sn * a_w[1], -sn * a_w[0] + c * a_w[1]])
        tilt_cmd = np.array([-a_h[1], a_h[0]]) / GRAVITY
        norm = np.linalg.norm(tilt_cmd)
        tilt_sat = norm > g.max_tilt
        if tilt_sat:
            tilt_cmd *= g.max_tilt / norm
        if not tilt_sat:
            s.pos_i = np.clip(s.pos_i + g.pos_ki * e_pos * dt, -g.pos_i_max, g.pos_i_max)

        # Tilt loop.
        rate_cmd = np.clip(g.att_kp * (tilt_cmd - est.tilt), -g.max_rate, g.max_rate)

        # Rate loop -> angular acceleration -> gimbal angle.
        e_rate = rate_cmd - est.rate[:2]
        alpha = g.rate_kp * e_rate + s.rate_i
        thrust_for_gain = max(s.thrust_model, 0.3 * v.hover_thrust)
        gimbal_unsat = -alpha * v.inertia_lateral / (thrust_for_gain * v.lever_arm)
        gimbal = np.clip(gimbal_unsat, -v.gimbal_limit, v.gimbal_limit)
        ok = _windup_ok(gimbal != gimbal_unsat, -e_rate, gimbal_unsat)
        s.rate_i = np.where(ok, np.clip(s.rate_i + g.rate_ki * e_rate * dt, -g.rate_i_max, g.rate_i_max), s.rate_i)

        # Altitude loop.
        e_z = ref.pos[2] - est.pos[2]
        a_z = g.alt_kp * e_z + g.alt_kd * (ref.vel[2] - est.vel[2]) + s.alt_i
        cos_tilt = max(est.rotation[2, 2], 0.7)
        thrust_unsat = v.mass * (GRAVITY + a_z) / cos_tilt
        thrust = float(np.clip(thrust_unsat, 0.0, v.thrust_max))
        if thrust == thrust_unsat or np.sign(e_z) != np.sign(thrust_unsat - thrust):
            s.alt_i = float(np.clip(s.alt_i + g.alt_ki * e_z * dt, -g.alt_i_max, g.alt_i_max))

        # The controller's own model of the motor lag, used only to schedule the gimbal gain.
        s.thrust_model += (1 - np.exp(-dt / v.thrust_time_constant)) * (thrust - s.thrust_model)
        return Command(gimbal=gimbal, thrust=thrust)
