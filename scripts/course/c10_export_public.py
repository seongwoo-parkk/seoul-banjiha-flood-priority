"""c10: 공개 저장소 반출과 공개 규칙 검사(D12).

usage: py scripts\\course\\c10_export_public.py --dst <PUB> [--check-only] [--forbidden <목록 파일>]

- --dst는 이미 있는 폴더여야 하고, 저장소를 품거나 저장소 안에 있으면 안 된다.
- 금지 문자열 목록(기본 config/release_forbidden_local.txt)이 없거나 비어 있으면 아무것도 복사하지 않고 종료 코드 1.
- 허용 목록(publish.ALLOW)을 저장소 루트에서 --dst로 복사하고 public_overlay/를 --dst 루트에 덮어쓴다.
  허용 목록에 들어도 publish.DENY_PATH에 걸리면 복사하지 않는다(거부 목록). git이 무시하는 파일과 링크도 복사하지 않는다.
  저장소에 .git이 없거나 git이 없으면 무시 파일을 거를 수 없으므로 아무것도 복사하지 않고 종료 코드 1.
- --dst의 기존 파일은 지우지 않는다. 원본에 없는 파일은 "남은 파일"로 찍기만 한다.
- 복사 뒤 scan_public(--dst, 금지 문자열 목록)을 돌린다. 위반이 있으면 한 줄씩 찍고 종료 코드 1,
  없으면 PUBLIC CHECK OK. 위반 줄에는 규칙과 경로만 적고 일치한 값은 적지 않는다.
- --check-only: 복사하지 않는다. 복사할 목록·거부·남은 파일을 찍고 --dst를 검사한다.
- 공개 저장소(<PUB>)는 반출본이다. <PUB>에서 직접 고치지 않는다.
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

from floodrisk.config import ROOT
from floodrisk.course import publish

ap = argparse.ArgumentParser()
ap.add_argument("--dst", required=True)
ap.add_argument("--check-only", action="store_true")
ap.add_argument("--forbidden", default=str(ROOT / "config" / "release_forbidden_local.txt"))
args = ap.parse_args()
dst = Path(args.dst).resolve()

forbidden = publish.load_forbidden(Path(args.forbidden))
if not forbidden:
    sys.exit("금지 문자열 목록이 없거나 비어 있다: 검사할 수 없으므로 반출하지 않는다")

info: dict = {}
try:
    copied, denied, stale = publish.export_public(ROOT, dst, dry_run=args.check_only, info=info)
except (ValueError, RuntimeError) as e:
    sys.exit(f"반출 중단: {e}")
verb = "복사할 파일" if args.check_only else "복사한 파일"
for title, items in ((verb, copied), ("거부(허용 목록 안이지만 금지 경로)", denied),
                     ("git 무시(복사하지 않음)", info["ignored"]), ("링크(따라가지 않음)", info["links"]),
                     ("남은 파일(원본에 없음, 지우지 않음)", stale)):
    print(f"{title}: {len(items)}개")
    for rel in items:
        print(f"  {rel}")

violations = publish.scan_public(dst, forbidden)
if violations:
    print(f"위반 {len(violations)}건")
    for v in violations:
        print(v)
    sys.exit(1)
print("PUBLIC CHECK OK")
