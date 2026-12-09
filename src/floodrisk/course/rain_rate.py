"""강도 안내(예보 Task 6): 시간당 최대 강우 구간별 과거 기록 비율, web/data/rain_rate.json 본문.

- 입력: 학습 행(data.train_frame)의 rain60·y·wave. 학습 사건 2020·2022·2023·2024만 받는다. 2025 행이 하나라도 있으면
  ValueError(2025 라벨은 E1 전용). 행 단위는 반지하 주택 × 호우이고, 결과는 서울 전체 구간 집계만이다(필지 단위 값 없음).
- 구간: 20 미만, 20–30, 30–40, 40–50, 50–60, 60–80, 80 이상(mm). 아래 경계 포함(40.0은 40–50). 행이 없는 구간도 n 0으로 남긴다.
- 구간 값: n = 행 수, k = 기록 수(y 합), rate = k ÷ n(n 0이면 null), share2022 = 그 구간 기록 중 2022년 몫(k 0이면 null).
- 공개 가림(D7, disclosure.suppress): 1차 = 기록 수 1–4를 "1–4"로. 2차 = 사건별 서울 합계는 다른 곳에 공개되어 있으므로
  (export seoul_public) 합계 − 공개 구간 합으로 가린 값이 정해지면 5 이상 공개 구간 중 가장 작은 것을 "가림"으로. 가린 구간은
  rate·share2022를 null로 둔다(비율 × n으로 기록 수가 되살아나지 않게). 2차로 가릴 구간이 없으면(합계를 가려야 하면) ValueError.
  c14는 학습 행의 사건별 기록 합계가 그 공개 값(reports/course/e2/event_out.csv pos)과 같은지 먼저 본다(rain_rate_doc public_totals).
- 2차 가림 구간의 rate_max(수정 1회차 Ruling 20): 공개 값(사건별 서울 합계의 합 − 공개 구간 합 − "1–4" 구간 최솟값 1)으로 구한 기록 비율
  상한(소수 6자리 올림). 점 값은 내지 않는다. 화면은 "… % 이하"로 보인다.
- 2022년 몫의 안전 검사: 공개 구간의 share2022 × k로 그 구간의 2022년 기록 수와 그 밖 기록 수가 정해진다. 둘 중 하나가 1–4이면
  가림 규칙(열 합계까지 보는 2차 가림)을 따로 정해야 하므로 쓰지 않고 ValueError(지금 자료에는 없다).
- share2022_all = 전체 학습 기록 중 2022년 몫(소수 3자리, ⑥ 상자 한계 줄의 수치). rate·share2022는 소수 6자리.
"""
from __future__ import annotations

import json
import math

import numpy as np
import pandas as pd

from floodrisk.course.data import TRAIN_WAVES
from floodrisk.course.disclosure import MASK_SECONDARY, MASK_SMALL, suppress

EVENT_WAVE = 2025                       # 검증 사건(라벨은 E1 전용)
EDGES: tuple[int, ...] = (20, 30, 40, 50, 60, 80)
BINS: tuple[tuple[int | None, int | None], ...] = tuple(zip((None, *EDGES), (*EDGES, None)))
DIGITS = 6                              # rate·share2022 소수 자릿수
CONTRACT = "1.2"                        # web/data 계약 판(floodrisk.course.export.CONTRACT와 같은 값)
SCRIPT = "scripts/course/c14_rain_rate.py"


def _check_frame(frame: pd.DataFrame) -> pd.DataFrame:
    """rain60·y·wave 검사. 2025 행·학습 사건 밖 연도·강우 결측·0과 1 밖의 라벨은 ValueError."""
    f = frame[["rain60", "y", "wave"]]
    waves = {int(w) for w in f["wave"].unique()}
    if EVENT_WAVE in waves:
        raise ValueError("2025 행이 있다: 2025 라벨은 강도 안내에 쓰지 않는다(E1 전용)")
    if bad := sorted(waves - set(TRAIN_WAVES)):
        raise ValueError(f"학습 사건(2020·2022·2023·2024) 밖의 연도: {bad}")
    if f["rain60"].isna().any():
        raise ValueError("강우(rain60) 결측이 있다")
    if not f["y"].isin([0, 1]).all():
        raise ValueError("라벨 y가 0·1이 아닌 행이 있다")
    return f


def bin_table(frame: pd.DataFrame) -> pd.DataFrame:
    """구간 7개의 [lo, hi, n, k, k2022](lo·hi는 mm 정수, 열린 쪽은 None). 아래 경계 포함."""
    f = _check_frame(frame)
    idx = np.searchsorted(np.asarray(EDGES, dtype=float), f["rain60"].to_numpy(dtype=float), side="right")
    y = f["y"].to_numpy(dtype=int)
    y22 = y * (f["wave"].to_numpy(dtype=int) == 2022)
    nb = len(BINS)
    return pd.DataFrame({
        "lo": pd.Series([lo for lo, _ in BINS], dtype=object),
        "hi": pd.Series([hi for _, hi in BINS], dtype=object),
        "n": np.bincount(idx, minlength=nb).astype(int),
        "k": np.bincount(idx, weights=y, minlength=nb).astype(int),
        "k2022": np.bincount(idx, weights=y22, minlength=nb).astype(int),
    })


def _small(v: int) -> bool:
    return 1 <= v <= 4


def _ceil(x: float) -> float:
    """소수 DIGITS자리 올림(상한이 참값보다 작아지지 않게). 부동소수 끝자리 때문에 한 단계 더 올리지 않도록 먼저 9자리로 반올림한다."""
    return math.ceil(round(x * 10 ** DIGITS, 9)) / 10 ** DIGITS


def mask_small(table: pd.DataFrame) -> pd.DataFrame:
    """[lo, hi, n, k, rate, share2022, rate_max]. 1차·2차 가림(모듈 설명). k는 정수 | "1–4" | "가림", 가린 구간의 rate·share2022는 None.

    rate_max(수정 1회차 Ruling 20) = 2차 가림 구간 기록 비율의 상한. 공개 값만으로 구한다: 가린 구간 합 S = 합계(사건별 서울 합계의 합, 공개)
    − 공개 구간 합, 상한 기록 수 = S − (다른 "1–4" 구간 수 × 최솟값 1) − (다른 "가림" 구간 × 0), n을 넘지 않게. rate_max = 상한 ÷ n을
    소수 6자리 올림. S는 이미 공개 값에서 정해지므로 상한은 "1–4" 구간이 될 수 있는 값(1–4)을 지우지 않는다. 점 값은 내지 않는다.
    그 밖의 구간은 None.
    """
    ks = [int(v) for v in table["k"]]
    total, parts = suppress(sum(ks), dict(enumerate(ks)))
    if isinstance(total, str):
        raise ValueError("2차로 가릴 5 이상 공개 구간이 없다(공개된 합계를 가려야 한다)")
    masked_sum = total - sum(v for v in parts.values() if not isinstance(v, str))
    n_small = sum(v == MASK_SMALL for v in parts.values())
    rows = []
    for i, r in enumerate(table.itertuples(index=False)):
        n, k, k22 = int(r.n), int(r.k), int(r.k2022)
        shown = parts[i]
        if shown == MASK_SECONDARY:
            cap = min(masked_sum - n_small, n)
            rows.append((r.lo, r.hi, n, shown, None, None, _ceil(cap / n) if n > 0 else None))
            continue
        if isinstance(shown, str):
            rows.append((r.lo, r.hi, n, shown, None, None, None))
            continue
        if k > 0 and (_small(k22) or _small(k - k22)):
            raise ValueError(f"구간 {r.lo}–{r.hi}: 2022년 몫이 2022년 또는 그 밖 기록 수 1–4를 드러낸다(가림 규칙을 정해야 한다)")
        rate = round(k / n, DIGITS) if n > 0 else None
        share = round(k22 / k, DIGITS) if k > 0 else None
        rows.append((r.lo, r.hi, n, k, rate, share, None))
    return pd.DataFrame(rows, columns=["lo", "hi", "n", "k", "rate", "share2022", "rate_max"], dtype=object)


def _num(v):
    """JSON 값: None은 그대로, 정수·실수는 파이썬 int·float, 글자는 그대로."""
    if v is None or isinstance(v, str):
        return v
    if isinstance(v, (int, np.integer)):
        return int(v)
    return float(v)


def note(years: list[int]) -> str:
    y = "·".join(str(w) for w in years)
    return (f"생성물: {SCRIPT}가 만든다. 손으로 고치지 않는다. 학습 자료 {y}년(반지하 주택 × 호우)의 시간당 최대 강우 구간별 "
            "반지하 주택 수 n, 기록 수 k, 기록 비율 rate = k ÷ n, 그 구간 기록 중 2022년 몫 share2022, 전체 기록 중 2022년 몫 share2022_all. "
            f"구간은 아래 경계 포함. 기록 수 1–4는 \"{MASK_SMALL}\", 합계에서 되살아나는 구간은 \"{MASK_SECONDARY}\"(2차 가림)으로 바꾸고 그 구간의 비율을 생략한다. "
            "2차 가림 구간의 rate_max = (사건별 서울 합계의 합 − 공개 구간 합 − \"1–4\" 구간 수) ÷ n, 소수 6자리 올림(공개 값으로 구한 상한, 점 값 아님).")


def _check_public_totals(frame: pd.DataFrame, public_totals: dict[int, int]) -> None:
    """사건별 기록 합계가 다른 곳에 공개된 서울 합계와 같은지(2차 가림·rate_max의 전제). 다르거나 빠지면 ValueError."""
    got = {int(w): int(v) for w, v in frame.groupby("wave")["y"].sum().items()}
    want = {int(w): int(v) for w, v in public_totals.items() if int(w) in got}
    if bad := sorted(w for w in got if want.get(w) != got[w]):
        raise ValueError(f"사건별 기록 합계가 공개 합계와 다르거나 공개 합계가 없다: {[(w, got[w], want.get(w)) for w in bad]}")


def rain_rate_doc(frame: pd.DataFrame, public_totals: dict[int, int] | None = None) -> dict:
    """rain_rate.json 본문 {contract, note, years, share2022_all, bins: [{lo, hi, n, k, rate, share2022, rate_max}]}.

    public_totals(사건 → 공개된 서울 기록 합계)를 넘기면 학습 행의 사건별 합계와 맞춰 보고 다르면 ValueError(c14는 e2 event_out.csv 값을 넘긴다).
    """
    if public_totals is not None:
        _check_public_totals(_check_frame(frame), public_totals)
    t = bin_table(frame)
    m = mask_small(t)
    years = sorted(int(w) for w in frame["wave"].unique())
    k, k22 = int(t["k"].sum()), int(t["k2022"].sum())
    bins = [{c: _num(v) for c, v in zip(m.columns, row)} for row in m.itertuples(index=False)]
    return {"contract": CONTRACT, "note": note(years), "years": years,
            "share2022_all": round(k22 / k, 3) if k > 0 else None, "bins": bins}


def render_json(doc: dict) -> str:
    """한 줄에 구간 하나(바뀐 곳이 diff에 보이게). UTF-8 글자 그대로, 끝 줄바꿈 LF 하나."""
    dump = lambda v: json.dumps(v, ensure_ascii=False, separators=(",", ":"))
    head = ",".join(f"{dump(key)}:{dump(doc[key])}" for key in ("contract", "note", "years", "share2022_all"))
    return "{" + head + ',"bins":[\n' + ",\n".join(dump(b) for b in doc["bins"]) + "\n]}\n"
