"""The C safety supervisor: its unit tests, and faults injected into simulated flights."""

import shutil
import subprocess

import numpy as np
import pytest

from tvcsim import cport
from tvcsim.cport import CLoop, run_episode_c
from tvcsim.scenarios import sample
from tvcsim.vehicle import load_vehicle

pytestmark = pytest.mark.skipif(not any(map(shutil.which, ("cc", "gcc", "clang"))), reason="no C compiler")
TESTS_C = cport.REPO / "firmware" / "test" / "tvc_c_tests.c"


def test_c_unit_tests_pass(tmp_path):
    exe = tmp_path / "tvc_c_tests"
    srcs = [TESTS_C, *sorted(cport.C_DIR.glob("*.c"))]
    subprocess.run(
        [cport.compiler(), *cport.CFLAGS, "-I", str(cport.C_DIR), *map(str, srcs), "-lm", "-o", str(exe)], check=True
    )
    run = subprocess.run([str(exe)], capture_output=True, text=True)
    assert run.returncode == 0, run.stdout
    assert run.stdout.strip().endswith(", 0 failed")


class Faulty(CLoop):
    """Corrupts the IMU stream from fault_t onwards, the way a failing sensor or bus would."""

    def __init__(self, vehicle, kind: str, fault_t: float = 3.0):
        super().__init__(vehicle, safety=True)
        self.kind, self.fault_n, self.n = kind, int(fault_t * 500), 0
        self.frozen = None

    def update_imu(self, gyro, accel):
        self.n += 1
        if self.n > self.fault_n:
            if self.kind == "frozen":
                self.frozen = self.frozen or (gyro.copy(), accel.copy())
                gyro, accel = self.frozen
            elif self.kind == "nan":
                gyro = np.array([gyro[0], np.nan, gyro[2]])
            elif self.kind == "dropout":
                return
        super().update_imu(gyro, accel)


def _fly(loop, scenario="nominal", seed=100_000):
    v = load_vehicle()
    return run_episode_c(sample(scenario, seed, v), v, loop)


def test_no_trip_in_a_nominal_flight():
    loop = CLoop(load_vehicle(), safety=True)
    r = _fly(loop)
    assert r.success and loop.supervisor.events == []


@pytest.mark.parametrize(
    "kind,fault,within",
    [("frozen", "imu_stuck", 0.11), ("nan", "imu_range", 0.011), ("dropout", "imu_stale", 0.021)],
)
def test_sensor_fault_in_flight_cuts_the_motors(kind, fault, within):
    loop = Faulty(load_vehicle(), kind)
    r = _fly(loop)
    abort = next(e for e in loop.supervisor.events if e["mode"] == "ABORT")
    assert fault in abort["faults"]
    assert 3.0 <= abort["t"] <= 3.0 + within
    assert not r.success  # with the motors off the vehicle falls; that is the intended outcome


def test_tilt_cutoff_in_a_push_that_tips_the_vehicle():
    loop = CLoop(load_vehicle(), safety=True)
    r = _fly(loop, "push", 100_001)
    abort = next(e for e in loop.supervisor.events if e["mode"] == "ABORT")
    assert abort["faults"] == ["tilt"]
    assert not r.success
