import numpy as np
import pytest

from tvcsim.evaluate import wilson
from tvcsim.stats import holm, mcnemar_exact, paired_bootstrap_ci


def test_wilson_known_values():
    # 95 % Wilson interval for 8/10 (textbook value 0.490 to 0.943).
    lo, hi = wilson(8, 10)
    assert lo == pytest.approx(0.490, abs=1e-3) and hi == pytest.approx(0.943, abs=1e-3)
    lo, hi = wilson(200, 200)
    assert hi == 1.0 and lo == pytest.approx(0.981, abs=1e-3)


def test_mcnemar_exact():
    assert mcnemar_exact(0, 0) == 1.0
    assert mcnemar_exact(5, 5) == 1.0
    # 0 vs 6 discordant: 2 * 0.5**6.
    assert mcnemar_exact(0, 6) == pytest.approx(2 * 0.5**6)
    assert mcnemar_exact(2, 10) == pytest.approx(mcnemar_exact(10, 2))


def test_paired_bootstrap_covers_the_difference():
    rng = np.random.default_rng(1)
    a = rng.random(200) < 0.7
    b = a.copy()
    b[:20] = ~b[:20]
    lo, hi = paired_bootstrap_ci(a, b, np.random.default_rng(0))
    d = a.mean() - b.mean()
    assert lo <= d <= hi
    # Identical results: a zero-width interval at zero.
    assert paired_bootstrap_ci(a, a, np.random.default_rng(0)) == (0.0, 0.0)


def test_holm():
    assert holm([0.01, 0.04, 0.03]) == pytest.approx([0.03, 0.06, 0.06])


def test_totals_count_every_case_once():
    from tvcsim.stats import totals

    results = {("A", "s1"): {1: True, 2: False}, ("A", "s2"): {1: True, 2: True}, ("B", "s1"): {1: False, 2: False}}
    t = {r["controller"]: r for r in totals(results)}
    assert (t["A"]["successes"], t["A"]["n"]) == (3, 4)
    assert (t["B"]["successes"], t["B"]["n"]) == (0, 2)
    assert t["A"]["ci"][0] < 0.75 < t["A"]["ci"][1]
