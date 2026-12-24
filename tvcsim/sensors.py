"""Sensor models: IMU (gyro + accelerometer) and an external position fix.

Controllers never read the simulator state. They read these measurements, passed through the
estimators in tvcsim.estimator.

IMU: gyro = w_body + bias + white noise; accel = specific force in the body frame + white noise.
White noise has standard deviation density * sqrt(sample rate), the discrete equivalent of the
datasheet noise density. Both are delayed by a fixed number of samples.

Position fix: world position with white noise and a delay. RK-1's parts list has a u-blox M10
GPS (metre-level), which cannot hold a hover to decimetres; the benchmark assumes a better fix
(RTK GNSS, optical flow + rangefinder, or motion capture indoors). Its numbers are assumptions.
"""

from __future__ import annotations

from collections import deque
from dataclasses import dataclass

import numpy as np

from tvcsim.vehicle import GRAVITY, Vehicle


@dataclass(frozen=True)
class SensorConfig:
    imu_rate: float
    gyro_noise_std: float  # rad/s per sample
    accel_noise_std: float  # m/s^2 per sample
    gyro_bias: np.ndarray  # rad/s, constant within an episode
    imu_delay_steps: int
    pos_rate: float = 10.0  # Hz: RTK with several constellations (ZED-F9P datasheet)
    pos_noise_std: tuple[float, float, float] = (0.02, 0.02, 0.02)  # m, assumed (RTK / mocap class)
    pos_delay_steps: int = 1  # samples at pos_rate (100 ms), assumed

    @staticmethod
    def from_vehicle(
        v: Vehicle, rng: np.random.Generator, noise_scale: float = 1.0, bias_scale: float = 1.0
    ) -> SensorConfig:
        bias = rng.uniform(-1.0, 1.0, 3) * v.gyro_bias_max * bias_scale
        return SensorConfig(
            imu_rate=v.imu_rate,
            gyro_noise_std=v.gyro_noise_density * np.sqrt(v.imu_rate) * noise_scale,
            accel_noise_std=v.accel_noise_density * np.sqrt(v.imu_rate) * noise_scale,
            gyro_bias=bias,
            imu_delay_steps=max(0, int(round(v.sensor_delay * v.imu_rate))),
            pos_noise_std=tuple(0.02 * noise_scale for _ in range(3)),
        )


@dataclass
class ImuSample:
    gyro: np.ndarray
    accel: np.ndarray


class Imu:
    def __init__(self, cfg: SensorConfig, rng: np.random.Generator):
        self.cfg = cfg
        self.rng = rng
        self.buffer: deque[ImuSample] = deque()

    def reset(self) -> None:
        self.buffer.clear()

    def sample(self, angvel_body: np.ndarray, rotation: np.ndarray, accel_world: np.ndarray) -> ImuSample:
        """Take a sample of the true state and return the (delayed) measurement."""
        c = self.cfg
        specific_force_world = accel_world + np.array([0.0, 0.0, GRAVITY])
        true = ImuSample(
            gyro=angvel_body + c.gyro_bias + self.rng.normal(0.0, c.gyro_noise_std, 3),
            accel=rotation.T @ specific_force_world + self.rng.normal(0.0, c.accel_noise_std, 3),
        )
        self.buffer.append(true)
        if len(self.buffer) <= c.imu_delay_steps:
            return self.buffer[0]
        return self.buffer.popleft()


class PositionFix:
    def __init__(self, cfg: SensorConfig, rng: np.random.Generator):
        self.cfg = cfg
        self.rng = rng
        self.buffer: deque[np.ndarray] = deque()

    def reset(self) -> None:
        self.buffer.clear()

    def sample(self, pos_world: np.ndarray) -> np.ndarray:
        meas = pos_world + self.rng.normal(0.0, self.cfg.pos_noise_std, 3)
        self.buffer.append(meas)
        if len(self.buffer) <= self.cfg.pos_delay_steps:
            return self.buffer[0]
        return self.buffer.popleft()
