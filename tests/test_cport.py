"""The C flight controller (firmware/lib/tvc_c) against the Python PID it ports."""

import re
import shutil
import subprocess

import pytest

from tvcsim import cport
from tvcsim.cport import CLoop, run_episode_c
from tvcsim.episode import run_episode
from tvcsim.evaluate import make_controller
from tvcsim.scenarios import sample
from tvcsim.sil import TOLERANCE, recorded_check
from tvcsim.vehicle import load_vehicle

pytestmark = pytest.mark.skipif(not any(map(shutil.which, ("cc", "gcc", "clang"))), reason="no C compiler")


def test_params_header_is_generated_from_the_config():
    assert cport.HEADER.read_text() == cport.header_text(), "run: python -m tvcsim.cport"


def test_c_code_uses_no_dynamic_memory():
    for src in cport.C_DIR.glob("*.[ch]"):
        text = re.sub(r"/\*.*?\*/", "", src.read_text(), flags=re.S)
        assert not re.search(r"\b(malloc|calloc|realloc|free|alloca)\s*\(", text), src.name
    # Undefined symbols of the compiled code: only libm and memset may appear.
    nm = shutil.which("nm")
    if nm is None:
        pytest.skip("no nm")
    out = subprocess.run([nm, "-u", "--format=just-symbols", str(cport.build())], capture_output=True, text=True)
    allowed = {"expf", "sqrtf", "atan2f", "acosf", "cosf", "sinf", "sincosf", "memset"}
    used = {s.split("@")[0] for s in out.stdout.split()} - {""}
    used = {s for s in used if not s.startswith("_")}
    assert used <= allowed, used - allowed


@pytest.mark.parametrize("scenario,seed", [("nominal", 100_000), ("push", 100_001), ("wind", 100_005)])
def test_c_matches_python_on_recorded_inputs(scenario, seed):
    worst = recorded_check(scenario, seed)
    for key, tol in TOLERANCE.items():
        assert worst[key] <= tol, (key, worst[key])


def test_c_in_the_loop_reproduces_the_python_episode():
    v = load_vehicle()
    case = sample("initial_tilt", 100_002, v)
    c = run_episode_c(case, v)
    py = run_episode(make_controller("PID", v), sample("initial_tilt", 100_002, v), v)
    assert c.success == py.success
    assert abs(c.max_tilt_deg - py.max_tilt_deg) < 1e-2
    assert abs(c.landing_error - py.landing_error) < 1e-3


def test_state_struct_fits_the_binding_buffer():
    assert CLoop().lib.tvc_ctrl_size() <= cport.STATE_BYTES
