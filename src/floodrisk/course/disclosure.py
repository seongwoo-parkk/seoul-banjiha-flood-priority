"""관측 기록 수 공개 가림(1차·2차·합계 가림, D7).

- 1차: 1–4건은 MASK_SMALL("1–4")로 바꾼다.
- 2차: 합계에서 공개 값을 빼서 가린 값이 되살아나면, 5 이상 공개 값 중 가장 작은 것을 MASK_SECONDARY("가림")로 바꾼다.
  고를 값이 없으면 합계를 가린다.
- 서울 → 구 → 동 한 번 적용으로는 관계 사이 차분(서울 − 다른 구, 구 = 동 합)이 남는다.
  mask_records는 recoverable_cells가 빌 때까지 값을 하나씩 더 가린다(판정 R47).
- 다른 곳에 공개된 구 합계(known_gu)는 공개 값으로 보고 가리지 않는다. 그 구의 동을 대신 가린다(판정 R50).
- 비공개 동(P4 30필지 미만)은 값을 내지 않는다. 구 관계에서 비공개 동 하나만 미지값이고 그 값이 1–4로 정해지면
  2차로 가린다. 0이나 5 이상으로 정해지는 것은 1–4 공개가 아니므로 그대로 둔다(판정 R50).
- 기록 수는 동 단위와 그보다 큰 구·서울 합계로만 낸다. records.json 본문은 mask_records가 만든다.
"""
from __future__ import annotations

import pandas as pd

MASK_SMALL = '1–4'       # en dash U+2013
MASK_SECONDARY = '가림'
MAX_ITER = 1000          # R47 추가 가림 횟수 상한(사건당). 칸마다 많아야 한 번 바뀌므로 서울 1 + 구 25 + 동 426을 넘지 않는다


def _small(v: int | str) -> bool:
    return not isinstance(v, str) and 1 <= v <= 4


def _primary(parts: dict[str, int | str]) -> dict[str, int | str]:
    """suppress 1단계: 1–4를 "1–4"로 바꾼다."""
    return {key: MASK_SMALL if _small(v) else v for key, v in parts.items()}


def _recoverable(k: int, u: int, R: int) -> bool:
    """suppress 4단계 조건. k = "1–4" 개수, u = "가림"·비공개 구성원 개수, R = 합계 − 공개 정수 합."""
    return k >= 1 and ((u == 0 and (k == 1 or R == k or R == 4 * k)) or (u >= 1 and R == k))


def _donor(values: dict[str, int | str], skip: frozenset[str] | set[str] = frozenset()) -> str | None:
    """suppress 5단계 대상: skip이 아닌 5 이상 공개 값 중 가장 작은 것의 키(동점은 키 오름차순). 없으면 None."""
    donors = [(v, key) for key, v in values.items() if not isinstance(v, str) and v >= 5 and key not in skip]
    return min(donors)[1] if donors else None


def mask_value(v: int) -> int | str:
    """1–4면 MASK_SMALL, 아니면 그대로(단일 합계에 쓴다)."""
    return MASK_SMALL if 1 <= v <= 4 else v


def suppress(total: int | str, parts: dict[str, int], hidden: set[str] | frozenset[str] = frozenset(),
             known: frozenset[str] | set[str] = frozenset()) -> tuple[int | str, dict[str, int | str]]:
    """합계와 구성원 값의 1차·2차·합계 가림.

    hidden: 값이 공개되지 않는 구성원(비공개 동). parts에 넣지 않고 미지값 개수로만 센다.
    known: 값이 다른 곳에 이미 공개된 parts 키(R46). 2차 가림 대상으로 고르지 않는다.
    1. parts의 1–4를 "1–4"로 바꾼다.
    2. 합계가 1–4면 합계를 "1–4"로 바꾸고 끝낸다. 합계가 이미 문자열이면 1차 가림만 하고 끝낸다.
    3. k = "1–4" 개수, R = 합계 − 공개 정수 합, u = "가림"·hidden 개수.
    4. 복원 가능: k ≥ 1이고 (u = 0이며 k = 1 또는 R = k 또는 R = 4k) 또는 (u ≥ 1이며 R = k).
    5. 복원 가능하면 known이 아닌 5 이상 공개 값 중 가장 작은 것(동점은 키 오름차순)을 "가림"으로 바꾼다.
       없으면 합계를 "가림"으로 바꾼다.
    """
    out = _primary(parts)
    if isinstance(total, str):
        return total, out
    if _small(total):
        return MASK_SMALL, out
    k = sum(v == MASK_SMALL for v in out.values())
    R = total - sum(v for v in out.values() if not isinstance(v, str))
    u = sum(v == MASK_SECONDARY for v in out.values()) + len(hidden)
    if not _recoverable(k, u, R):
        return total, out
    d = _donor(out, known)
    if d is None:
        return MASK_SECONDARY, out
    out[d] = MASK_SECONDARY
    return total, out


def _exposed(total: int | str, parts: dict[str, int | str], hidden: list[str]) -> tuple[bool, list[str], list[str]]:
    """관계 하나(합계 = Σ parts + Σ 비공개 구성원)에서 정해지는 값.

    반환: (가린 합계가 정해지나, 정해지는 가린 parts 키, 1–4로 정해지는 비공개 구성원 키).
    """
    masked = sorted(key for key, v in parts.items() if isinstance(v, str))
    if isinstance(total, str):
        return not masked and not hidden, [], []
    k = sum(parts[key] == MASK_SMALL for key in masked)
    R = total - sum(v for v in parts.values() if not isinstance(v, str))
    if _recoverable(k, len(masked) - k + len(hidden), R) or (len(masked) == 1 and not hidden):
        return False, masked, []
    return False, [], list(hidden) if not masked and len(hidden) == 1 and 1 <= R <= 4 else []


def recoverable_cells(seoul: int | str, gu: dict[str, int | str], dong: dict[str, dict[str, int | str]],
                      hidden_by_gu: dict[str, set[str] | frozenset[str]],
                      known_totals: dict[str, int] | None = None) -> list[tuple[str, str, str]]:
    """한 사건의 공개 값에서 차분으로 정해지는 값 목록(R47·R50). 빈 목록이면 안전하다.

    seoul: 서울 합계 값. gu: 구 코드 → 구 합계 값. dong: 구 코드 → {공개 동 코드: 값}.
    hidden_by_gu: 구 코드 → 비공개 동 코드. 값은 정수 | "1–4" | "가림"이다.
    known_totals: 구 코드 → 다른 곳에 공개된 그 구의 참합계(R50). 관계 S에서는 공개 값으로,
      그 구의 관계 G에서는 화면 값이 가려져 있어도 아는 합계로 쓴다.
    관계 S는 서울 합계 = Σ 구 합계, 관계 G(구)는 구 합계 = Σ 공개 동 + Σ 비공개 동이다.
    관계마다 "1–4"·"가림"·비공개 구성원·가린 합계를 미지값으로 둔다. "가림"은 모두 0 이상 미지값으로 본다
    (R50 대체 가림은 5 미만 값도 "가림"으로 바꾸므로 5 이상 하한을 쓰지 않는다). 다음이면 정해진다고 본다.
    - 합계가 공개 정수이고 suppress 4단계 조건이 맞으면 가린 구성원 모두
    - 합계가 공개 정수이고 미지값이 가린 구성원 하나뿐이면 그 구성원
    - 합계가 가려졌고 구성원이 모두 공개 정수(비공개 구성원 없음)이면 합계
    - 합계가 공개 정수이고 미지값이 비공개 구성원 하나뿐이며 그 값(합계 − 공개 합)이 1–4이면 그 비공개 구성원
    항목은 (관계, 단위, 코드)다. 관계는 'seoul'(S) 또는 구 코드(G), 단위는 'seoul'·'gu'·'dong'·'hidden'이고
    서울 합계의 코드는 'seoul'이다. 순서는 S, 구 코드 오름차순의 G이고, 관계 안에서는 합계, 구성원 키 오름차순,
    비공개 구성원이다.
    """
    known_totals = known_totals or {}
    out: list[tuple[str, str, str]] = []
    total_ok, keys, _ = _exposed(seoul, {g: known_totals.get(g, v) for g, v in gu.items()}, [])
    out += [('seoul', 'seoul', 'seoul')] * total_ok + [('seoul', 'gu', g) for g in keys]
    for g in sorted(gu):
        total_ok, keys, hid = _exposed(known_totals.get(g, gu[g]), dong.get(g, {}), sorted(hidden_by_gu.get(g, ())))
        out += [(g, 'gu', g)] * total_ok + [(g, 'dong', d) for d in keys] + [(g, 'hidden', h) for h in hid]
    return out


def _known_fallback(values: dict[str, int | str]) -> str | None:
    """R50: 5 이상 공개 동이 없는 known 구에서 더 가릴 동. 공개 값(0 포함) 중 가장 작은 것(동점은 키 오름차순),
    그것도 없으면 키가 가장 작은 "1–4" 동("가림"으로 넓힌다). 둘 다 없으면 None."""
    public = [(v, key) for key, v in values.items() if not isinstance(v, str)]
    if public:
        return min(public)[1]
    small = sorted(key for key, v in values.items() if v == MASK_SMALL)
    return small[0] if small else None


def _until_safe(seoul: int | str, gu: dict[str, int | str], dong: dict[str, dict[str, int | str]],
                hidden_by_gu: dict[str, frozenset[str]], known_totals: dict[str, int]) -> int | str:
    """R47·R50: recoverable_cells가 빌 때까지 한 값씩 더 가린다. gu·dong은 제자리에서 바꾸고 서울 값을 돌려준다.

    첫 항목의 관계에서 더 가린다. 값을 "가림"으로 바꾸기만 하고 되돌리지 않는다.
    - 관계 S: known이 아닌 5 이상 공개 구 중 가장 작은 것(동점은 키 오름차순). 없으면 서울 합계.
    - 관계 G(known 아닌 구): 5 이상 공개 동 중 가장 작은 것. 없으면 그 구 합계.
      (비공개 동 노출은 합계 ≥ 5와 공개 동 값 0·5 이상에서만 생기므로 5 이상 공개 동이 늘 있다.)
    - 관계 G(known 구): 5 이상 공개 동 중 가장 작은 것, 없으면 _known_fallback. 구 합계는 가리지 않는다.
    더 가릴 값이 없으면 바로 ValueError를 낸다. 가린 합계는 "1–4"든 "가림"이든 검사에서 같은 미지값이므로
    "1–4" 합계를 "가림"으로 바꾸는 것은 진행이 아니다. 이 경우는 다른 곳에 공개된 구 합계가 값을 정할 때 생긴다
    (예: 합계 1–4인 known 구의 구성원이 하나뿐). MAX_ITER번 가린 뒤에도 남으면 ValueError를 낸다.
    """
    known = frozenset(known_totals)
    n = 0
    while items := recoverable_cells(seoul, gu, dong, hidden_by_gu, known_totals):
        if n == MAX_ITER:
            raise ValueError(f"mask_records: {MAX_ITER}번 가려도 복원되는 값이 남는다: {items[:5]}")
        rel = items[0][0]
        if rel == 'seoul':
            d = _donor(gu, known)
            if d is not None:
                gu[d] = MASK_SECONDARY
            elif not isinstance(seoul, str):
                seoul = MASK_SECONDARY
            else:
                raise ValueError(f"mask_records: 관계 'seoul'에서 더 가릴 값이 없다: {items[0]}")
        else:
            d = _donor(dong[rel])
            if d is None and rel in known:
                d = _known_fallback(dong[rel])
            if d is not None:
                dong[rel][d] = MASK_SECONDARY
            elif rel not in known and not isinstance(gu[rel], str):
                gu[rel] = MASK_SECONDARY
            else:
                raise ValueError(f"mask_records: 관계 {rel!r}에서 더 가릴 값이 없다"
                                 f"(다른 곳에 공개된 구 합계가 값을 정하는 경우): {items[0]}")
        n += 1
    return seoul


def mask_records(counts: pd.DataFrame, known_gu: dict[int, set[str]] | None = None) -> dict:
    """계약 records.json 본문 {waves, dong, gu, seoul}.

    counts: 열 sgg, adm_cd2, wave, n_rec, published. 비공개 동을 포함한 모든 동이다.
    known_gu: 사건 → 구 합계가 다른 곳에 공개된 구 코드(R46·R50). 사건은 int, 구 코드는 str로 맞춘다.
      입력에 없는 사건이나 그 사건에 없는 구가 있으면 ValueError를 낸다.
      이 구는 서울 단계 suppress와 관계 S의 추가 가림에서 기증 구로 고르지 않는다. 구 단계에서는 1차 가림만 하고
      (합계를 가리지 않는다) 2차 가림은 _until_safe가 동에 한다. 검사에서는 입력 합계를 아는 값으로 쓴다.
    사건마다 suppress(서울 합계, 구 합계)를 먼저 적용하고, 구마다
    suppress(앞 단계의 그 구 값, 공개 동 값, hidden=그 구의 비공개 동)을 적용한다.
    이어서 recoverable_cells가 빌 때까지 더 가린다(R47, _until_safe). dong에는 공개 동만 넣는다.
    값의 키는 사건 연도 문자열, waves는 정수 목록이다. 정수는 파이썬 int로 낸다.
    """
    c = counts.assign(sgg=counts['sgg'].astype(str), adm_cd2=counts['adm_cd2'].astype(str),
                      wave=counts['wave'].astype(int), published=counts['published'].astype(bool))
    c = c.sort_values(['wave', 'sgg', 'adm_cd2'])
    waves = sorted(int(w) for w in c['wave'].unique())
    kg = {int(w): frozenset(str(g) for g in gs) for w, gs in (known_gu or {}).items()}
    if bad := sorted(set(kg) - set(waves)):
        raise ValueError(f"mask_records: known_gu의 사건 {bad}이 입력에 없다")
    dong: dict[str, dict[str, int | str]] = {}
    gu: dict[str, dict[str, int | str]] = {}
    seoul: dict[str, int | str] = {}
    for w in waves:
        cw, key = c[c['wave'] == w], str(w)
        gu_tot = {g: int(n) for g, n in cw.groupby('sgg')['n_rec'].sum().items()}
        known = kg.get(w, frozenset())
        if bad := sorted(known - set(gu_tot)):
            raise ValueError(f"mask_records: known_gu[{w}]의 구 {bad}가 입력에 없다")
        s_v, gu_v = suppress(int(cw['n_rec'].sum()), gu_tot, known=known)
        dong_v: dict[str, dict[str, int | str]] = {}
        hidden: dict[str, frozenset[str]] = {}
        for g, cg in cw.groupby('sgg'):
            pub = cg[cg['published']]
            hidden[g] = frozenset(cg.loc[~cg['published'], 'adm_cd2'])
            parts = {d: int(n) for d, n in zip(pub['adm_cd2'], pub['n_rec'])}
            if g in known:
                dong_v[g] = _primary(parts)
            else:
                gu_v[g], dong_v[g] = suppress(gu_v[g], parts, hidden=hidden[g])
        seoul[key] = _until_safe(s_v, gu_v, dong_v, hidden, {g: gu_tot[g] for g in sorted(known)})
        for g, v in gu_v.items():
            gu.setdefault(g, {})[key] = v
        for vals in dong_v.values():
            for d, v in vals.items():
                dong.setdefault(d, {})[key] = v
    return {'waves': waves, 'dong': dong, 'gu': gu, 'seoul': seoul}
