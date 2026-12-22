"""Physics validation against hand-derived answers.

Tolerances are stated per test. MuJoCo's RK4 integrates constant-force motion exactly up to
round-off, so pure kinematics gets a tight tolerance. Rotational tests run for a short time so the
small-angle formula still holds; their tolerance covers the second-order angle terms.
"""

from __future__ import annotations

import math

import numpy as np
import pytest

from tvcsim.actuators import Gimbal, Thrust
from tvcsim.sim import RocketSim, Wind, thrust_direction
from tvcsim.vehicle import GRAVITY, load_vehicle

V = load_vehicle()
HIGH = (0.0, 0.0, 50.0)  # far from the ground so contacts play no part


def make(**kw) -> RocketSim:
    kw.setdefault("drag", False)
    return RocketSim(V, **kw)


def test_model_mass_and_inertia_match_config():
    sim = make()
    b = sim.body
    assert sim.model.body_mass[b] == pytest.approx(V.mass, rel=1e-9)
    np.testing.assert_allclose(
        sim.model.body_inertia[b], [V.inertia_lateral, V.inertia_lateral, V.inertia_axial], rtol=1e-9
    )


def test_rests_on_its_feet():
    # Standing on the ground with no thrust, the vehicle settles and stays upright.
    sim = make()
    sim.step((0, 0), 0.0, duration=1.0)
    assert sim.tilt < 1e-3
    # CoM height within 2 mm of the CAD figure (soft contact penetration is allowed).
    assert sim.pos[2] == pytest.approx(V.com_height, abs=2e-3)


def test_free_fall():
    # z(t) = z0 - g t^2 / 2. RK4 is exact for constant acceleration: tolerance 1e-6 m.
    sim = make()
    sim.reset(pos=HIGH)
    t = 1.0
    sim.step((0, 0), 0.0, duration=t)
    assert sim.time == pytest.approx(t)
    assert sim.pos[2] == pytest.approx(HIGH[2] - 0.5 * GRAVITY * t**2, abs=1e-6)
    assert sim.vel[2] == pytest.approx(-GRAVITY * t, abs=1e-6)


def test_hover_thrust_holds_altitude():
    # T = m g upright: zero net force. Over 2 s the drift must stay below 1 mm.
    sim = make()
    sim.reset(pos=HIGH, thrust=V.hover_thrust)
    sim.step((0, 0), V.hover_thrust, duration=2.0)
    assert abs(sim.pos[2] - HIGH[2]) < 1e-3
    assert np.linalg.norm(sim.pos[:2]) < 1e-6


@pytest.mark.parametrize("axis", [0, 1])
def test_angular_acceleration_from_fixed_gimbal(axis):
    # Torque about the CoM from thrust T at angle d, lever arm L below the CoM: |M| = T L sin d.
    # alpha = M / I. Measured over 20 ms, where the body turns < 0.1 deg: tolerance 0.5 %.
    d = math.radians(3.0)
    gim = np.zeros(2)
    gim[axis] = d
    sim = make()
    sim.reset(pos=HIGH, thrust=V.hover_thrust, gimbal=gim)
    t = 0.02
    sim.step(gim, V.hover_thrust, duration=t)
    alpha_expected = V.hover_thrust * V.lever_arm * math.sin(d) / V.inertia_lateral
    w = sim.angvel_body
    # The pivot is below the CoM, so a positive gimbal angle about an axis is a negative torque about it.
    expected = np.zeros(3)
    expected[axis] = -alpha_expected * t
    np.testing.assert_allclose(w, expected, rtol=5e-3, atol=1e-9)
    # The same side force accelerates the CoM: a = T sin d / m (tolerance 0.5 %).
    a_lat = V.hover_thrust * math.sin(d) / V.mass
    lat = sim.vel[1] if axis == 0 else sim.vel[0]
    sign = -1 if axis == 0 else 1
    assert lat == pytest.approx(sign * a_lat * t, rel=5e-3)


def test_roll_from_differential_thrust():
    # Roll torque k_q dT about the body axis: alpha = k_q dT / I_axial. Tolerance 0.5 %.
    sim = make()
    total, diff = V.hover_thrust, 2.0
    sim.reset(pos=HIGH, thrust=total)
    sim.thrust.diff = diff
    sim.step((0, 0), total, diff, duration=0.02)
    alpha = V.roll_torque_per_thrust * diff / V.inertia_axial
    assert sim.angvel_body[2] == pytest.approx(alpha * 0.02, rel=5e-3)
    assert abs(sim.angvel_body[0]) < 1e-9 and abs(sim.angvel_body[1]) < 1e-9


def test_servo_step_is_first_order_when_not_rate_limited():
    # 3 deg step: initial slew 0.052 / 0.03 = 1.7 rad/s, below the 6.5 rad/s limit, so the response
    # is exactly 1 - exp(-t / tau). Checked at t = tau and 3 tau to 1e-9 rad.
    g = Gimbal(V.gimbal_time_constant, V.gimbal_rate_limit, V.gimbal_limit)
    step = math.radians(3.0)
    dt = 1e-3
    out = []
    for _ in range(int(round(3 * g.tau / dt))):
        out.append(g.step(np.array([step, 0.0]), dt)[0])
    k_tau = int(round(g.tau / dt)) - 1
    assert out[k_tau] == pytest.approx(step * (1 - math.exp(-1)), abs=1e-9)
    assert out[-1] == pytest.approx(step * (1 - math.exp(-3)), abs=1e-9)


def test_servo_full_swing_is_rate_limited_then_settles():
    # -6.5 deg to +6.5 deg: the lag asks for 7.6 rad/s at first, above the limit, so the first
    # samples move at exactly the rate limit; the end point is the clipped command.
    g = Gimbal(V.gimbal_time_constant, V.gimbal_rate_limit, V.gimbal_limit)
    g.reset((-V.gimbal_limit, 0.0))
    dt = 1e-4
    prev = g.angle[0]
    first = g.step(np.array([1.0, 0.0]), dt)[0]  # command beyond the limit is clipped
    assert (first - prev) / dt == pytest.approx(V.gimbal_rate_limit, rel=1e-9)
    for _ in range(5000):
        g.step(np.array([1.0, 0.0]), dt)
    assert g.angle[0] == pytest.approx(V.gimbal_limit, abs=1e-6)


def test_motor_lag_and_differential_headroom():
    th = Thrust(V.thrust_time_constant, V.thrust_max)
    dt = 1e-3
    for _ in range(int(round(V.thrust_time_constant / dt))):
        th.step(10.0, 0.0, dt)
    assert th.total == pytest.approx(10.0 * (1 - math.exp(-1)), rel=1e-9)
    # Near full thrust the differential is limited so neither motor exceeds T_max / 2.
    assert th.clip_command(V.thrust_max - 1.0, 5.0) == (V.thrust_max - 1.0, 1.0)
    assert th.clip_command(0.5, -5.0) == (0.5, -0.5)


def test_thrust_direction_is_unit_and_signed():
    for d in [(0.1, 0.0), (0.0, 0.1), (0.05, -0.08)]:
        assert np.linalg.norm(thrust_direction(np.array(d))) == pytest.approx(1.0)
    assert thrust_direction(np.array([0.0, 0.1]))[0] > 0
    assert thrust_direction(np.array([0.1, 0.0]))[1] < 0


def test_terminal_velocity_with_drag():
    # Falling with no thrust, axial drag balances weight at v = sqrt(2 m g / (rho CdA)).
    # After 15 s (about 10 time constants) the speed is within 0.5 % of it.
    sim = RocketSim(V, drag=True)
    sim.reset(pos=(0.0, 0.0, 2000.0))
    sim.step((0, 0), 0.0, duration=15.0)
    v_t = math.sqrt(2 * V.weight / (V.air_density * V.drag_area_axial))
    assert -sim.vel[2] == pytest.approx(v_t, rel=5e-3)


def test_steady_wind_drag_force():
    # Upright, hovering, in a 5 m/s wind: the initial lateral acceleration is the drag force / m.
    w = 5.0
    sim = RocketSim(V, drag=True, wind=Wind(steady=np.array([w, 0.0, 0.0])))
    sim.reset(pos=HIGH, thrust=V.hover_thrust)
    sim.step((0, 0), V.hover_thrust, duration=0.01)
    f = 0.5 * V.air_density * V.drag_area_lateral * w * w
    assert sim.vel[0] / 0.01 == pytest.approx(f / V.mass, rel=1e-2)
    # Drag acts above the CoM, so the wind tips the nose downwind (positive about body y).
    assert sim.angvel_body[1] > 0


def _tip_trajectory(dt: float) -> np.ndarray:
    sim = make(physics_dt=dt)
    gim = np.array([0.0, math.radians(1.0)])
    sim.reset(pos=HIGH, thrust=V.hover_thrust, angvel_body=(0.3, 0.0, 0.0))
    sim.step(gim, V.hover_thrust, duration=1.0)
    return np.concatenate([sim.pos, sim.quat])


def test_timestep_convergence():
    # A 1 s manoeuvre with gimbal lag, rate and attitude change, run at four timesteps.
    # The difference to the finest run must shrink as the step shrinks, and the 1 ms default must
    # be within 1 mm and 1e-5 (quaternion, about 0.001 deg) of the 0.25 ms run. Position converges
    # at first order because external forces are held constant over each step; 1 mm after a 1 s
    # manoeuvre is far below what the controllers or sensors can resolve.
    dts = [4e-3, 2e-3, 1e-3, 2.5e-4]
    runs = [_tip_trajectory(dt) for dt in dts]
    ref = runs[-1]
    errs = [np.linalg.norm(r - ref) for r in runs[:-1]]
    assert errs[0] > errs[1] > errs[2]
    assert np.linalg.norm(runs[2][:3] - ref[:3]) < 1e-3
    assert np.linalg.norm(runs[2][3:] - ref[3:]) < 1e-5
