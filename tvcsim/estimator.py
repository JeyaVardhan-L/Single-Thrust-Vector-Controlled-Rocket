"""State estimator shared by every controller.

Why not the firmware's Mahony filter: in flight the accelerometer measures thrust and drag
divided by mass, which point along the body axis whatever the tilt, so using it as a gravity
reference pulls the tilt estimate toward level whenever the vehicle leans to accelerate. Tried
first (kp = 1); the tilt estimate was off by 1 to 3 deg and the position loop oscillated.

What this filter does instead (a loosely coupled complementary filter):
- Attitude: integrate the bias-corrected gyro.
- Position and velocity: one linear Kalman filter per world axis, state (p, v, b), driven by the
  accelerometer rotated into the world frame and corrected by the position fix. b absorbs any
  acceleration error.
- A position fix is old by the time it arrives. It is compared with what the filter estimated at
  that moment (a short history of position and velocity), and the correction is carried forward to
  the present and into the history.
- A tilt error shows up as a horizontal acceleration error b = g (phi_y, -phi_x). The filter
  rotates the attitude estimate to remove it (gain k_tilt) and integrates the same correction
  into the gyro bias estimate (gain ki_bias). Yaw is not observable (no magnetometer) and drifts
  with the residual gyro bias.

Gains (k_tilt = 0.7 /s, ki_bias = 0.3, bias random walk 0.2 m/s^2/sqrt(s)) come from a sweep over
k_tilt in {0.3, 0.5, 0.7, 1}, ki_bias in {0.05, 0.1, 0.3}, walk in {0.1, 0.2, 0.4}. Sets that fail
tests/test_estimator.py were dropped; of the rest, this one landed the most PID flights on tuning
seeds 0 to 39.
"""

from __future__ import annotations

from collections import deque
from dataclasses import dataclass

import numpy as np

from tvcsim.vehicle import GRAVITY

HISTORY_STEP = 0.01  # s between stored states, so the history stays a few hundred bytes in C


def quat_to_rot(q: np.ndarray) -> np.ndarray:
    w, x, y, z = q
    return np.array(
        [
            [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)],
            [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
            [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)],
        ]
    )


def quat_mul(a: np.ndarray, b: np.ndarray) -> np.ndarray:
    aw, ax, ay, az = a
    bw, bx, by, bz = b
    return np.array(
        [
            aw * bw - ax * bx - ay * by - az * bz,
            aw * bx + ax * bw + ay * bz - az * by,
            aw * by - ax * bz + ay * bw + az * bx,
            aw * bz + ax * by - ay * bx + az * bw,
        ]
    )


def tilt_angles(q: np.ndarray) -> np.ndarray:
    """Tilt of the nose expressed as rotations about body x and body y (rad), yaw removed.

    Exact for any yaw: the up vector seen in the body frame is u = R^T e_z, and
    theta_x = atan2(u_y, u_z) ... with signs chosen so that theta = (2 q_x, 2 q_y) for small angles.
    """
    r = quat_to_rot(q)
    u = r[2, :]  # world up in body coordinates
    return np.array([np.arctan2(u[1], u[2]), -np.arctan2(u[0], u[2])])


def tilt_quat(tilt: np.ndarray) -> np.ndarray:
    """Quaternion for a rotation by tilt[0] about x then tilt[1] about y (small-angle use)."""
    ax = np.array([tilt[0], tilt[1], 0.0])
    ang = np.linalg.norm(ax)
    if ang < 1e-12:
        return np.array([1.0, 0.0, 0.0, 0.0])
    n = ax / ang
    return np.concatenate([[np.cos(ang / 2)], np.sin(ang / 2) * n])


@dataclass
class Estimate:
    pos: np.ndarray  # world, m
    vel: np.ndarray  # world, m/s
    quat: np.ndarray  # body-to-world (w, x, y, z)
    rate: np.ndarray  # body angular rate, bias removed, rad/s

    @property
    def rotation(self) -> np.ndarray:
        return quat_to_rot(self.quat)

    @property
    def tilt(self) -> np.ndarray:
        return tilt_angles(self.quat)

    @property
    def yaw(self) -> float:
        r = self.rotation
        return float(np.arctan2(r[1, 0], r[0, 0]))


class Estimator:
    def __init__(
        self,
        imu_dt: float,
        pos_noise_std: float,
        accel_noise_std: float,
        k_tilt: float = 0.7,
        ki_bias: float = 0.3,
        bias_walk: float = 0.2,
        fix_delay: float = 0.1,
    ):
        self.dt = imu_dt
        self.k_tilt = k_tilt
        self.ki_bias = ki_bias
        self.r_pos = pos_noise_std**2
        self.q_acc = accel_noise_std**2 * imu_dt  # velocity random walk per step, (m/s)^2
        self.q_bias = bias_walk**2 * imu_dt  # acceleration-bias random walk per step, (m/s^2)^2
        self.every = max(1, int(round(HISTORY_STEP / imu_dt)))  # IMU samples between stored states
        self.lag = int(round(fix_delay / (self.every * imu_dt)))  # stored states between a fix and now
        self.reset()

    def reset(self, pos=(0.0, 0.0, 0.0), quat=(1.0, 0.0, 0.0, 0.0), vel=(0.0, 0.0, 0.0)) -> None:
        self.q = np.asarray(quat, dtype=float).copy()
        self.gyro_bias = np.zeros(3)
        self.rate = np.zeros(3)
        self.x = np.zeros((3, 3))  # per world axis: position, velocity, acceleration bias
        self.x[:, 0] = pos
        self.x[:, 1] = vel
        self.p = np.tile(np.diag([1e-4, 1e-4, 1e-2]), (3, 1, 1))
        self.history = deque([self.x[:, :2].copy() for _ in range(self.lag + 1)], maxlen=self.lag + 1)
        self.samples = 0

    def tilt_error(self) -> np.ndarray:
        """Attitude error (world frame) implied by the horizontal acceleration bias.

        If the estimated rotation is (I + [phi]x) R, the accelerometer rotated into the world frame
        reads g (phi_y, -phi_x, 0) too much horizontally, which the filter sees as a bias b.
        """
        b = self.x[:, 2]
        return np.array([-b[1], b[0], 0.0]) / GRAVITY

    def update_imu(self, gyro: np.ndarray, accel: np.ndarray) -> None:
        dt = self.dt
        rot = quat_to_rot(self.q)
        corr_body = rot.T @ (-self.k_tilt * self.tilt_error())
        self.gyro_bias -= self.ki_bias * corr_body * dt
        self.rate = gyro - self.gyro_bias
        w = self.rate + corr_body
        dq = np.concatenate([[0.0], 0.5 * w * dt])
        self.q = self.q + quat_mul(self.q, dq)
        self.q /= np.linalg.norm(self.q)

        a_world = quat_to_rot(self.q) @ accel - np.array([0.0, 0.0, GRAVITY])
        f = np.array([[1.0, dt, -0.5 * dt * dt], [0.0, 1.0, -dt], [0.0, 0.0, 1.0]])
        b = np.array([0.5 * dt * dt, dt, 0.0])
        qd = np.diag([0.0, self.q_acc, self.q_bias])
        for i in range(3):
            self.x[i] = f @ self.x[i] + b * a_world[i]
            self.p[i] = f @ self.p[i] @ f.T + qd
        if self.samples % self.every == 0:
            self.history.append(self.x[:, :2].copy())
        self.samples += 1

    def update_position(self, pos_meas: np.ndarray) -> None:
        h = np.array([1.0, 0.0, 0.0])
        then = self.history[0]
        step = np.zeros((3, 3))
        for i in range(3):
            s = h @ self.p[i] @ h + self.r_pos
            k = self.p[i] @ h / s
            step[i] = k * (pos_meas[i] - then[i, 0])
            self.x[i] = self.x[i] + step[i]
            self.p[i] = self.p[i] - np.outer(k, h @ self.p[i])
        for age, past in enumerate(reversed(self.history)):
            past[:, 0] += step[:, 0] - step[:, 1] * age * self.every * self.dt
            past[:, 1] += step[:, 1]

    def estimate(self) -> Estimate:
        return Estimate(self.x[:, 0].copy(), self.x[:, 1].copy(), self.q.copy(), self.rate.copy())
