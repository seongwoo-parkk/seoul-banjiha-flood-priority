"""자연 3차 스플라인 기저(D9): ESL 식 5.4–5.5의 절단 거듭제곱 기저."""
from __future__ import annotations

from collections.abc import Sequence

import numpy as np


def natural_cubic_basis(x: np.ndarray, knots: Sequence[float]) -> np.ndarray:
    """매듭 ξ_1 < … < ξ_K의 자연 3차 스플라인 기저 (n, K−1). 상수열은 넣지 않는다.

    열은 [x, d_1 − d_{K−1}, …, d_{K−2} − d_{K−1}]이고 d_k(x) = ((x−ξ_k)₊³ − (x−ξ_K)₊³) / (ξ_K − ξ_k)다.
    ξ_1 왼쪽과 ξ_K 오른쪽에서 선형이다. 매듭 25·40·60·80·100·115이면
    R `ns(knots=c(40, 60, 80, 100), Boundary.knots=c(25, 115))`와 같은 함수 공간(5열)이다.
    """
    x = np.asarray(x, dtype=float)
    xi = np.asarray(knots, dtype=float)

    def d(k: int) -> np.ndarray:
        return (np.maximum(x - xi[k], 0.0) ** 3 - np.maximum(x - xi[-1], 0.0) ** 3) / (xi[-1] - xi[k])

    last = d(len(xi) - 2)
    return np.column_stack([x] + [d(k) - last for k in range(len(xi) - 2)])
