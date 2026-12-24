"""The Teensy bench program (firmware/rk1-c): checks that run without the board or its toolchain."""

import re
import shutil
import subprocess

import numpy as np
import pytest

from tvcsim import cport
from tvcsim.cport import REPO

FW = REPO / "firmware"
MAIN = FW / "rk1-c" / "src" / "main.cpp"
CXX = next((c for c in ("g++", "clang++", "c++") if shutil.which(c)), None)


@pytest.mark.skipif(CXX is None, reason="no C++ compiler")
def test_bench_program_type_checks_against_the_c_library():
    inc = ["test/stubs", "lib/tvc_core", "lib/tvc_hal", "lib/tvc_c", "rocket/include"]
    cmd = [CXX, "-std=gnu++17", "-fsyntax-only", "-Wall", "-Wextra", "-Werror"]
    cmd += [a for d in inc for a in ("-I", str(FW / d))] + [str(MAIN)]
    run = subprocess.run(cmd, capture_output=True, text=True)
    assert run.returncode == 0, run.stderr


@pytest.mark.skipif(not any(map(shutil.which, ("cc", "gcc", "clang"))), reason="no C compiler")
def test_board_glue_unit_tests_pass(tmp_path):
    exe = tmp_path / "tvc_board_tests"
    srcs = [FW / "test" / "tvc_board_tests.c", cport.C_DIR / "tvc_board.c"]
    cmd = [cport.compiler(), *cport.CFLAGS, "-I", str(cport.C_DIR), *map(str, srcs), "-lm", "-o", str(exe)]
    subprocess.run(cmd, check=True)
    run = subprocess.run([str(exe)], capture_output=True, text=True)
    assert run.returncode == 0, run.stdout
    assert run.stdout.strip().endswith(", 0 failed")


@pytest.fixture(scope="module")
def bench_sim(tmp_path_factory):
    """The real main.cpp linked against a simulated board (firmware/test/bench_sim.cpp)."""
    out = tmp_path_factory.mktemp("bench")
    objs = []
    for src in sorted(cport.C_DIR.glob("*.c")):
        objs.append(out / f"{src.stem}.o")
        subprocess.run(
            [cport.compiler(), *cport.CFLAGS, "-I", str(cport.C_DIR), "-c", str(src), "-o", str(objs[-1])], check=True
        )
    inc = ["test/stubs", "lib/tvc_core", "lib/tvc_hal", "lib/tvc_c", "rocket/include"]
    cmd = [CXX, "-std=gnu++17", "-O1", "-Wall", "-Wextra", "-Werror"]
    cmd += [a for d in inc for a in ("-I", str(FW / d))]
    cmd += [str(FW / "test" / "bench_sim.cpp"), *map(str, objs), "-lm", "-o", str(out / "bench_sim")]
    subprocess.run(cmd, check=True)
    return out / "bench_sim"


# Exit code 3: the program is still waiting at boot, with the motors off. Exit code 4: the watchdog
# reset the chip.
SCENARIOS = {
    "fly_and_disarm": 0,
    "program_hangs_in_flight": 4,
    "radio_lost_in_flight": 0,
    "radio_switch_on_at_boot": 0,
    "radio_connects_late_with_switch_on": 0,
    "launch_while_tipped_over": 0,
    "accelerometer_clips": 0,
    "tilted_while_armed": 0,
    "pitch_stick_drives_pitch_axis": 0,
    "moved_during_calibration": 3,
}


@pytest.mark.skipif(CXX is None, reason="no C++ compiler")
@pytest.mark.parametrize("scenario", SCENARIOS)
def test_bench_program_on_a_simulated_board(bench_sim, scenario):
    run = subprocess.run([str(bench_sim), scenario], capture_output=True, text=True, timeout=60)
    assert run.returncode == SCENARIOS[scenario], run.stdout
    if scenario == "program_hangs_in_flight":
        assert "motors were running" in run.stdout  # the reset is what has to stop them


def test_actuators_are_written_only_from_the_supervisor_output():
    src = re.sub(r"//.*", "", MAIN.read_text())
    # Only writeOutputs touches the servos and ESCs ...
    assert len(re.findall(r"\.writeMicroseconds\(", src)) == 2
    assert len(re.findall(r"\bwriteEsc\(PIN_ESC_", src)) == 2
    body = src[src.index("static void writeOutputs") :]
    body = body[: body.index("\n}\n")]
    assert body.count("writeMicroseconds") == 2 and body.count("writeEsc(") == 2
    # ... and it is called with the all-off command at boot or the supervisor's output, nothing else.
    args = re.findall(r"\bwriteOutputs\((\w+)\)", src)
    assert sorted(args) == ["off", "out"]
    assert re.search(r"tvc_safety_step\(&safety, &in, &cmd, &out, now\)", src)


def test_motors_are_off_before_anything_else_at_boot():
    src = MAIN.read_text()
    setup = src[src.index("void setup()") :]
    assert setup.index("writeOutputs(off)") < setup.index("Serial.begin")
    assert setup.index("writeOutputs(off)") < setup.index("imu.begin()")


@pytest.mark.parametrize("tilt_deg", [(0.0, 0.0), (5.0, -3.0), (-20.0, 12.0)])
def test_boot_attitude_from_the_accelerometer(tilt_deg):
    import ctypes as ct

    from tvcsim.estimator import quat_to_rot, tilt_angles, tilt_quat

    q_true = tilt_quat(np.radians(tilt_deg))
    accel = quat_to_rot(q_true).T @ np.array([0.0, 0.0, 9.81])  # specific force at rest, body frame
    out = (ct.c_float * 4)()
    so = cport.lib()
    so.tvc_quat_from_accel.argtypes = [ct.POINTER(ct.c_float)] * 2
    so.tvc_quat_from_accel((ct.c_float * 3)(*accel), out)
    q = np.array(out[:], dtype=float)
    assert abs(np.linalg.norm(q) - 1) < 1e-6
    assert np.allclose(tilt_angles(q), tilt_angles(q_true), atol=1e-5)
