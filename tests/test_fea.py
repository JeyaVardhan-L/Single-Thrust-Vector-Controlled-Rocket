"""The stress solver against beam theory. Needs the optional `fea` group: uv run --group fea pytest."""

import sys
from pathlib import Path

import numpy as np
import pytest

pytest.importorskip("skfem")
pytest.importorskip("pyamg")
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts" / "fea"))

from solver import E_MPA, Part  # noqa: E402


def test_cantilever_matches_beam_theory():
    from skfem import MeshTet

    length, side, load = 40.0, 5.0, 10.0  # mm, mm, N
    m = MeshTet.init_tensor(np.linspace(0, length, 25), np.linspace(0, side, 5), np.linspace(0, side, 5))
    part = Part(m.p, m.t)
    x = part.x
    u = part.solve(np.isclose(x[0], 0.0), [(np.isclose(x[0], length), (0.0, 0.0, -load))])

    inertia = side**4 / 12
    deflection = load * length**3 / (3 * E_MPA * inertia)
    assert np.abs(u[part.dofs][2]).max() == pytest.approx(deflection, rel=0.05)

    # bending stress M c / I on the top face a quarter of the way along, clear of the clamp
    vm = part.von_mises(u)
    centre = part.mesh.p[:, part.mesh.t].mean(axis=1)
    near = (np.abs(centre[0] - length / 4) < 1.0) & (centre[2] > 0.75 * side)
    stress = load * (length - length / 4) * (side / 2) / inertia
    assert vm[near].max() == pytest.approx(stress, rel=0.12)
