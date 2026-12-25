"""Estimator checks on an open-loop hover, where the true state is known exactly."""

from __future__ import annotations

import numpy as np

from tvcsim.estimator import Estimator, quat_to_rot, tilt_angles, tilt_quat
from tvcsim.sensors import Imu, PositionFix, SensorConfig
from tvcsim.sim import RocketSim
from tvcsim.vehicle import load_vehicle

V = load_vehicle()


def _hover(bias, seconds=10.0, tilt=(0.0, 0.0), seed=0):
    rng = np.random.default_rng(seed)
    cfg = SensorConfig.from_vehicle(V, rng)
    cfg = SensorConfig(**{**cfg.__dict__, "gyro_bias": np.asarray(bias, float)})
    imu, fix = Imu(cfg, rng), PositionFix(cfg, rng)
    sim = RocketSim(V, drag=False)
    q0 = tilt_quat(np.asarray(tilt))
    sim.reset(pos=(0, 0, 20.0), quat=q0, thrust=V.hover_thrust)
    est = Estimator(1 / cfg.imu_rate, cfg.pos_noise_std[0], cfg.accel_noise_std)
    est.reset(pos=(0, 0, 20.0), quat=q0)
    errs = []
    for k in range(int(seconds * 1000)):
        if k % 2 == 0:
            s = imu.sample(sim.angvel_body, sim.rotation, sim.data.qacc[:3].copy())
            est.update_imu(s.gyro, s.accel)
            errs.append(np.linalg.norm(tilt_angles(est.q) - tilt_angles(sim.quat)))
        if k % round(1000 / cfg.pos_rate) == 0:
            est.update_position(fix.sample(sim.pos))
        sim.step((0, 0), V.hover_thrust)
    return sim, est, np.array(errs)


def test_tilt_error_stays_small_with_gyro_bias():
    # A 0.5 deg/s bias on both tilt axes (the datasheet maximum), unknown at the start, would
    # integrate to 5 deg in 10 s. The filter must hold the tilt error below 1 deg during the
    # transient (gains chosen by a sweep, see the Estimator docstring) and below 0.2 deg at the end.
    b = V.gyro_bias_max
    sim, est, errs = _hover((b, -b, 0.0))
    assert np.degrees(errs.max()) < 1.0
    assert np.degrees(errs[-250:].mean()) < 0.2
    # The tilt-axis bias is learned to within 30 %.
    np.testing.assert_allclose(est.gyro_bias[:2], [b, -b], rtol=0.3)


def test_tilted_hover_is_tracked():
    # Hovering at a fixed 5 deg tilt (open loop) the vehicle accelerates sideways at g tan(5 deg);
    # an accelerometer-as-gravity filter would read level. This one must stay within 0.5 deg.
    _, _, errs = _hover((0.0, 0.0, 0.0), seconds=4.0, tilt=(0.0, np.radians(5.0)))
    assert np.degrees(errs.max()) < 0.5


def test_position_and_velocity_track_the_fix():
    # With 2 cm fixes at 20 Hz, 100 ms old, the filter is good to about 1 cm in position and 4 cm/s in velocity
    # (one standard deviation per axis). Over five seeds the RMS must stay below 2 cm and 6 cm/s.
    dp, dv = [], []
    for seed in range(5):
        sim, est, _ = _hover((0.0, 0.0, 0.0), seconds=3.0, seed=seed)
        dp.append(est.x[:, 0] - sim.pos)
        dv.append(est.x[:, 1] - sim.vel)
    assert np.sqrt(np.mean(np.square(dp))) < 0.02
    assert np.sqrt(np.mean(np.square(dv))) < 0.06


def test_quat_to_rot_matches_mujoco():
    sim = RocketSim(V)
    q = tilt_quat(np.array([0.2, -0.1]))
    sim.reset(pos=(0, 0, 5.0), quat=q)
    np.testing.assert_allclose(quat_to_rot(sim.quat), sim.rotation, atol=1e-12)
