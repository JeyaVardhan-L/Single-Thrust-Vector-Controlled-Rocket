"""Phase 4 exercises: the statistics behind the benchmark table.

Fill in each function, then run `uv run pytest exercises/phase_4`. Background in
docs/learn/phase-4.md. NumPy and the standard library only (no scipy.stats).
"""

from __future__ import annotations

import numpy as np


def wilson(k: int, n: int, z: float = 1.96) -> tuple[float, float]:
    """Wilson score interval for k successes in n trials.

    centre = (p + z^2/2n) / (1 + z^2/n),  half = z sqrt(p(1-p)/n + z^2/4n^2) / (1 + z^2/n), clipped to [0, 1].
    """
    raise NotImplementedError


def mcnemar_exact(b: int, c: int) -> float:
    """Two-sided exact McNemar p-value: 2 * P(X <= min(b, c)) for X ~ Binomial(b + c, 1/2), capped at 1."""
    raise NotImplementedError


def paired_bootstrap_ci(a: np.ndarray, b: np.ndarray, rng: np.random.Generator, n_boot: int = 10_000,
                        level: float = 0.95) -> tuple[float, float]:
    """Percentile interval for mean(a) - mean(b), resampling CASES (the same index for a and b).

    Draw all indices at once with rng.integers(0, len(a), (n_boot, len(a))) so the result matches the reference.
    """
    raise NotImplementedError


def holm(pvalues: list[float]) -> list[float]:
    """Holm step-down adjusted p-values, returned in the input order."""
    raise NotImplementedError


def breaking_point(levels: list[float], success: list[float], threshold: float = 0.5) -> float | None:
    """First level (in the given order) whose success rate is below threshold, or None."""
    raise NotImplementedError
