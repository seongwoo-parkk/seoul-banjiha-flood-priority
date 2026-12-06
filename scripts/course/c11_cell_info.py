"""c11: 100m 공개 칸의 소재지 라벨(도로명·법정동)과 구역 조건 표(계약 1.2 cell_info, F10).

usage: py scripts\\course\\c11_cell_info.py

- 건축물대장 표제부 zip(data/raw/building_register/)을 디스크에 풀지 않고 스트리밍으로 읽어 서울 행(시군구 코드 11…)만 남긴다.
  필드 번호(0부터)는 scripts/prototype/B/analyze_b2.py TCOLS와 같다: 5 지번 대지위치, 6 도로명 대지위치, 8 시군구 코드,
  9 법정동 코드, 10 대지구분, 11 번, 12 지. 구분자 '|', 머리줄 없음, 인용 없음. 인코딩(UTF-8·CP949)은 첫 바이트로 정한다.
- 필드 배치 단언(첫 1,000행): 시군구·법정동 코드가 5자리 숫자, 지번 대지위치가 "서울"로 시작, 비어 있지 않은 도로명 대지위치가
  "서울"로 시작(도로명 주소가 없는 건물은 빈 칸이다), 도로명 대지위치에서 도로명을, 지번 대지위치에서 법정동을 읽을 수 있다.
  실패하면 종료 코드 1.
- 표제부 행의 필지 고유번호(address.pnu_from_title)로 P4 필지(data.load_unit_pnu)와 맞춘다. P4 일치율이 0.95 미만이면 종료 코드 1.
- 칸 라벨은 address.cell_address, 구역 조건은 address.cell_facts(features.unit_static)다. 공개 칸은 export.public_cells
  (칸 파일과 같은 규칙: (구, 칸) P4 5곳 이상, 다수 동이 공개 동)이다.
- 출력: reports/course/web/cell_info.csv(공개 칸만, 열 gu_cd, id, road, bjd, units, elev_m, slope_deg, apr_year, grnd,
  units_mean, d1011_m), reports/course/cell_info/run_log.json.
- 인쇄·실행 기록에는 일치율·비율·개수만 적는다. 행·필지 식별자·주소는 인쇄하지 않는다.
"""
from __future__ import annotations

import re
import sys
import time
import zipfile

import pandas as pd

from floodrisk.config import raw
from floodrisk.course import address, data, export, features
from floodrisk.course.settings import proc, rep

TITLE_ZIP = raw("building_register", "건축물대장_표제부_202610.zip")
FIELDS = {5: "addr", 6: "road_addr", 8: "sgg", 9: "bjd", 10: "plat_gb", 11: "bun", 12: "ji"}
N_ASSERT = 1000
MIN_MATCH = 0.95
MIN_PARSE = 0.9                                                 # 단언 행에서 도로명·법정동을 읽은 비율 하한
CHUNK = 500_000
OUT_COLS = ["gu_cd", "id", "road", "bjd", *address.FACT_COLS]
_D5 = re.compile(r"\d{5}")

t0 = time.time()


def log(msg: str) -> None:
    print(f"[cell_info] {msg} ({time.time() - t0:.0f}s)", flush=True)


def fail(msg: str) -> None:
    print(f"FAIL {msg}", flush=True)
    sys.exit(1)


def detect_encoding(z: zipfile.ZipFile, member: zipfile.ZipInfo) -> str:
    """첫 1 MiB(마지막 줄바꿈까지)가 UTF-8로 읽히면 utf-8(BOM이 있으면 utf-8-sig), 아니면 CP949로 읽히면 cp949."""
    with z.open(member) as f:
        head = f.read(1 << 20)
    if head.startswith(b"\xef\xbb\xbf"):
        return "utf-8-sig"
    cut = head[: head.rfind(b"\n") + 1] or head
    for enc in ("utf-8", "cp949"):
        try:
            cut.decode(enc)
            return enc
        except UnicodeDecodeError:
            continue
    fail("표제부 인코딩을 UTF-8·CP949로 읽지 못했다")
    return ""


def check_layout(first: pd.DataFrame) -> dict:
    """첫 N_ASSERT행 필드 배치 단언. 실패하면 종료 코드 1. 집계만 돌려준다."""
    road = first["road_addr"].str.strip()
    has_road = road != ""
    res = {
        "rows": int(len(first)),
        "sgg_5digit": int(first["sgg"].map(lambda s: bool(_D5.fullmatch(s))).sum()),
        "bjd_5digit": int(first["bjd"].map(lambda s: bool(_D5.fullmatch(s))).sum()),
        "jibun_seoul": int(first["addr"].str.startswith("서울").sum()),
        "road_nonempty": int(has_road.sum()),
        "road_seoul": int((has_road & road.str.startswith("서울")).sum()),
        "road_parsed": int(road[has_road].map(lambda s: address.road_name(s) is not None).sum()),
        "bjd_parsed": int(first["addr"].map(lambda s: address.bjd_name(s) is not None).sum()),
    }
    n = res["rows"]
    ok = (n == N_ASSERT and res["sgg_5digit"] == n and res["bjd_5digit"] == n and res["jibun_seoul"] == n
          and res["road_nonempty"] >= n // 2 and res["road_seoul"] == res["road_nonempty"]
          and res["road_parsed"] >= MIN_PARSE * res["road_nonempty"] and res["bjd_parsed"] >= MIN_PARSE * n)
    print(f"{'OK  ' if ok else 'FAIL'} 필드 배치(첫 {n:,}행): 시군구 5자리 {res['sgg_5digit']}, 법정동 5자리 {res['bjd_5digit']}, "
          f"지번 대지위치 '서울' {res['jibun_seoul']}, 도로명 대지위치 비어 있지 않음 {res['road_nonempty']} 중 '서울' "
          f"{res['road_seoul']}·도로명 읽음 {res['road_parsed']}, 법정동 읽음 {res['bjd_parsed']}", flush=True)
    if not ok:
        fail("표제부 필드 배치가 analyze_b2.py TCOLS 기준과 다르다")
    return res


def read_title() -> tuple[pd.DataFrame, dict]:
    """표제부 서울 행 [addr, road_addr, sgg, bjd, plat_gb, bun, ji]와 읽기 집계."""
    with zipfile.ZipFile(TITLE_ZIP) as z:
        members = [i for i in z.infolist() if not i.is_dir()]
        if len(members) != 1:
            fail(f"표제부 zip 안 파일이 1개가 아니다: {len(members)}개")
        enc = detect_encoding(z, members[0])
        log(f"인코딩 {enc}, 압축 안 파일 {members[0].file_size:,} 바이트")
        parts, n_all, layout = [], 0, None
        with z.open(members[0]) as f:
            reader = pd.read_csv(f, sep="|", header=None, dtype=str, usecols=list(FIELDS), quoting=3,
                                 keep_default_na=False, encoding=enc, chunksize=CHUNK)
            for ch in reader:
                ch = ch.rename(columns=FIELDS)
                if layout is None:
                    layout = check_layout(ch.iloc[:N_ASSERT])
                n_all += len(ch)
                parts.append(ch[ch["sgg"].str.startswith("11")])
    t = pd.concat(parts, ignore_index=True)
    return t, {"encoding": enc, "rows_all": n_all, "rows_seoul": int(len(t)), "layout": layout}


# --- 표제부 → 필지 고유번호·도로명·법정동 ---
raw_title, read_info = read_title()
log(f"표제부 전체 {read_info['rows_all']:,}행 중 서울 {read_info['rows_seoul']:,}행")
key = [address.pnu_from_title(*v) for v in zip(raw_title["sgg"], raw_title["bjd"], raw_title["plat_gb"], raw_title["bun"],
                                                  raw_title["ji"])]
road_of = {a: address.road_name(a) for a in raw_title["road_addr"].unique()}
bjd_of = {a: address.bjd_name(a) for a in raw_title["addr"].unique()}
title = pd.DataFrame({"pnu": key, "road": raw_title["road_addr"].map(road_of), "bjd": raw_title["addr"].map(bjd_of)})
n_key = int(title["pnu"].notna().sum())
title = title[title["pnu"].notna()].reset_index(drop=True)
del raw_title
log(f"필지 고유번호를 만든 서울 행 {n_key:,}개({n_key / read_info['rows_seoul']:.4f}), "
    f"도로명 읽음 {title['road'].notna().mean():.4f}, 법정동 읽음 {title['bjd'].notna().mean():.4f}")
if bad := int(title["road"].dropna().map(address.has_number_token).sum()):
    fail(f"번지 숫자 토큰이 있는 도로명 {bad}개")

# --- P4 필지 일치율 ---
static = features.unit_static()
units = static[["unit_id", "sgg", "cell_id"]].merge(data.load_unit_pnu(), on="unit_id", how="inner", validate="one_to_one")
if len(units) != len(static):
    fail(f"단위 키와 정적 표의 필지 수가 다르다: {len(units):,} ≠ {len(static):,}")
matched = units["pnu"].isin(set(title["pnu"]))
rate = float(matched.mean())
pub = export.public_cells(static)
in_pub = units.set_index(["sgg", "cell_id"]).index.isin(pub.set_index(["sgg", "cell_id"]).index)
rate_pub = float(matched[in_pub].mean())
print(f"{'OK  ' if rate >= MIN_MATCH else 'FAIL'} P4 필지 표제부 일치율 {rate:.4f}({int(matched.sum()):,} / {len(units):,}), "
      f"공개 칸 안 {rate_pub:.4f}(기준 {MIN_MATCH})", flush=True)
if rate < MIN_MATCH:
    sys.exit(1)

# --- 칸 라벨·구역 조건(공개 칸) ---
labels = address.cell_address(units[["sgg", "cell_id", "pnu"]], title[title["pnu"].isin(set(units["pnu"]))])
facts = address.cell_facts(static)
out = (pub[["sgg", "cell_id"]]
       .merge(labels, on=["sgg", "cell_id"], how="left", validate="one_to_one")
       .merge(facts, on=["sgg", "cell_id"], how="left", validate="one_to_one"))
if len(out) != len(pub) or out[list(address.FACT_COLS)].isna().any().any():
    fail("공개 칸에 구역 조건이 없는 칸이 있다")
out = out.rename(columns={"sgg": "gu_cd", "cell_id": "id"})[OUT_COLS].sort_values(["gu_cd", "id"]).reset_index(drop=True)
has_road, has_bjd = out["road"].notna(), out["bjd"].notna()
shares = {"road": float(has_road.mean()), "bjd_only": float((~has_road & has_bjd).mean()),
          "none": float((~has_road & ~has_bjd).mean())}
print(f"공개 칸 {len(out):,}개(구 {out['gu_cd'].nunique()}개): 도로명 {shares['road']:.4f}, 법정동만 {shares['bjd_only']:.4f}, "
      f"둘 다 없음 {shares['none']:.4f}", flush=True)
ranges = {c: [float(out[c].min()), float(out[c].max())] for c in address.FACT_COLS}
print("구역 조건 범위(공개 칸): " + ", ".join(f"{c} {lo:g}–{hi:g}" for c, (lo, hi) in ranges.items()), flush=True)

dst = rep("web", "cell_info.csv")
out.to_csv(dst, index=False, encoding="utf-8", lineterminator="\n")
log(f"wrote {dst.name} ({dst.stat().st_size:,} 바이트, {len(out):,}행)")

data.write_run_log_with_panel(
    "cell_info",
    inputs=[TITLE_ZIP, proc("unit_static.parquet"), *(proc("tables", f"{n}.parquet") for n in export.TABLES),
            rep("e5", "dong_indicators.csv"), raw("admdong", "HangJeongDong_ver20220701.geojson")],
    extra={
        "script": "scripts/course/c11_cell_info.py",
        "out": "reports/course/web/cell_info.csv",
        "title_read": read_info,
        "title_seoul_rows_with_key": n_key,
        "p4_title_match_rate": round(rate, 6),
        "p4_title_match_rate_public_cells": round(rate_pub, 6),
        "n_p4": int(len(units)),
        "n_cells_public": int(len(out)),
        "label_shares": {k: round(v, 6) for k, v in shares.items()},
        "fact_ranges": ranges,
        "seconds": int(time.time() - t0),
    },
)
log("done")
