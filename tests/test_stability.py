"""The linear PID stability check agrees with the obvious limits."""

from __future__ import annotations

from tvcsim.control.pid import PidGains
from tvcsim.stability import critical_tau, max_eigenvalue
from tvcsim.vehicle import load_vehicle

V = load_vehicle()


def test_nominal_servo_is_stable_and_a_very_slow_one_is_not():
    p = PidGains()
    assert max_eigenvalue(V, p, V.gimbal_time_constant) < 1.0
    assert max_eigenvalue(V, p, 0.5) > 1.0
    tau = critical_tau(V, p)
    assert V.gimbal_time_constant < tau < 0.5
    # A stiffer position loop has less margin against servo lag.
    assert critical_tau(V, PidGains(pos_kp=2.4, pos_kd=2.5)) < tau
