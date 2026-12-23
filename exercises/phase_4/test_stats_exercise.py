"""Checks for exercises/phase_4/stats.py against tvcsim."""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import pytest

sys.path.insert(0, str(Path(__file__).parent))
import stats as ex  # noqa: E402

from tvcsim import stats as ref  # noqa: E402
from tvcsim.evaluate import wilson as ref_wilson  # noqa: E402


@pytest.mark.parametrize("k,n", [(0, 10), (8, 10), (200, 200), (97, 200), (1, 1)])
def test_wilson(k, n):
    assert ex.wilson(k, n) == pytest.approx(ref_wilson(k, n))


@pytest.mark.parametrize("b,c", [(0, 0), (0, 6), (3, 9), (20, 25), (40, 1)])
def test_mcnemar(b, c):
    assert ex.mcnemar_exact(b, c) == pytest.approx(ref.mcnemar_exact(b, c))


def test_bootstrap():
    rng = np.random.default_rng(3)
    a, b = rng.random(200) < 0.6, rng.random(200) < 0.5
    assert ex.paired_bootstrap_ci(a, b, np.random.default_rng(0)) == pytest.approx(
        ref.paired_bootstrap_ci(a, b, np.random.default_rng(0)))


def test_holm():
    p = [0.2, 0.001, 0.03, 0.04, 0.01]
    assert ex.holm(p) == pytest.approx(ref.holm(p))


def test_breaking_point():
    assert ex.breaking_point([0, 10, 20, 30], [1.0, 0.9, 0.4, 0.1]) == 20
    assert ex.breaking_point([0, 10], [1.0, 0.9]) is None
