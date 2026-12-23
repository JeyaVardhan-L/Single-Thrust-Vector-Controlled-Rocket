"""Checks for exercises/phase_5/control_loop.c against the reference flight code and tvcsim."""

from __future__ import annotations

import ctypes as ct
import subprocess
from pathlib import Path

import numpy as np
import pytest

from tvcsim import cport
from tvcsim.estimator import quat_mul

HERE = Path(__file__).parent
F = ct.c_float
FP = ct.POINTER(F)


class Gains(ct.Structure):
    _fields_ = [(n, F) for n in "att_kp rate_kp rate_ki max_rate rate_i_max inertia lever_arm gimbal_limit dt".split()]


@pytest.fixture(scope="module")
def ex(tmp_path_factory):
    so = tmp_path_factory.mktemp("ex") / "libex.so"
    cmd = [cport.compiler(), *cport.CFLAGS, "-shared", "-fPIC", str(HERE / "control_loop.c"), "-lm", "-o", str(so)]
    subprocess.run(cmd, check=True)
    lib = ct.CDLL(str(so))
    lib.ex_quat_step.argtypes = [FP, FP, F]
    lib.ex_kf_predict.argtypes = [FP, FP, F, F, F, F]
    lib.ex_axis_step.argtypes = [FP, ct.POINTER(Gains), F, F, F, F]
    lib.ex_axis_step.restype = F
    lib.ex_next_mode.argtypes = [ct.c_int] * 6
    return lib


def arr(x):
    return (F * len(x))(*x)


def test_quat_step(ex):
    rng = np.random.default_rng(0)
    for _ in range(20):
        q = rng.normal(size=4)
        q /= np.linalg.norm(q)
        w, dt = rng.normal(size=3), 0.002
        ref = q + quat_mul(q, np.concatenate([[0.0], 0.5 * w * dt]))
        ref /= np.linalg.norm(ref)
        cq = arr(q)
        ex.ex_quat_step(cq, arr(w), dt)
        assert np.allclose(cq[:], ref, atol=1e-6)


def test_kf_predict(ex):
    rng = np.random.default_rng(1)
    dt, qa, qb = 0.002, 4.8e-7, 8e-5
    f = np.array([[1, dt, -0.5 * dt * dt], [0, 1, -dt], [0, 0, 1]])
    for _ in range(10):
        x, a = rng.normal(size=3), float(rng.normal())
        m = rng.normal(size=(3, 3))
        p = m @ m.T * 1e-3
        cx, cp = arr(x), arr(p.ravel())
        ex.ex_kf_predict(cx, cp, a, dt, qa, qb)
        assert np.allclose(cx[:], f @ x + np.array([0.5 * dt * dt, dt, 0]) * a, atol=1e-6)
        assert np.allclose(np.reshape(cp[:], (3, 3)), f @ p @ f.T + np.diag([0, qa, qb]), atol=1e-7)


def _axis_ref(state, g, tilt_cmd, tilt, rate, thrust):
    rate_cmd = np.clip(g.att_kp * (tilt_cmd - tilt), -g.max_rate, g.max_rate)
    e = rate_cmd - rate
    unsat = -(g.rate_kp * e + state[0]) * g.inertia / (thrust * g.lever_arm)
    gim = np.clip(unsat, -g.gimbal_limit, g.gimbal_limit)
    if not (gim != unsat and np.sign(-e) == np.sign(unsat)):
        state[0] = np.clip(state[0] + g.rate_ki * e * g.dt, -g.rate_i_max, g.rate_i_max)
    return gim


def test_axis_step_tracks_the_reference_through_saturation(ex):
    c = cport.config()
    g = Gains(c["att_kp"], c["rate_kp"], c["rate_ki"], c["max_rate"], c["rate_i_max"], c["inertia_lateral"],
              c["lever_arm"], c["gimbal_limit"], c["control_dt"])
    ri, ref_state = F(0.0), [0.0]
    rng = np.random.default_rng(2)
    # A slow sweep through large tilt errors, so the gimbal saturates and the anti-windup matters.
    for k in range(400):
        tilt = 0.3 * np.sin(k / 40) + 0.01 * rng.normal()
        rate, thrust = 0.5 * rng.normal(), 10.4
        out = ex.ex_axis_step(ct.byref(ri), ct.byref(g), 0.0, tilt, rate, thrust)
        ref = _axis_ref(ref_state, g, 0.0, np.float32(tilt), np.float32(rate), thrust)
        assert out == pytest.approx(ref, abs=1e-5), k
        assert ri.value == pytest.approx(ref_state[0], abs=1e-5), k


@pytest.mark.parametrize(
    "mode,switch,pin,launch,faults,arm_ok,want",
    [
        (0, 1, 0, 0, 0, 1, 1),  # SAFE -> ARMED
        (0, 1, 0, 0, 0, 0, 0),  # not ready
        (1, 1, 0, 1, 0, 1, 2),  # ARMED -> FLIGHT
        (1, 1, 1, 1, 0, 1, 0),  # pin back in
        (1, 1, 0, 1, 1, 1, 3),  # fault while armed
        (2, 1, 0, 1, 1, 1, 3),  # fault in flight
        (2, 1, 0, 0, 0, 1, 1),  # launch off
        (2, 1, 1, 1, 0, 1, 2),  # pin in flight does not cut
        (2, 0, 0, 1, 0, 1, 0),  # kill switch
        (3, 1, 0, 0, 0, 1, 3),  # abort latches
        (3, 0, 0, 0, 1, 1, 0),  # switch off clears it
        (7, 1, 0, 0, 0, 1, 3),  # corrupted mode
    ],
)
def test_next_mode(ex, mode, switch, pin, launch, faults, arm_ok, want):
    assert ex.ex_next_mode(mode, switch, pin, launch, faults, arm_ok) == want
