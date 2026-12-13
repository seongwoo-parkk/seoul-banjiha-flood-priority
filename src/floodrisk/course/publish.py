"""공개 저장소 반출과 공개 규칙 검사(D12), 공개 README 블록 채우기와 한계·시사점 고정 문장.

- 반출은 허용 목록(ALLOW) 복사다. 허용 목록에 들어도 DENY_PATH에 걸리면 복사하지 않는다.
- git이 무시하는 파일은 반출하지 않는다(추적하지 않아도 무시 대상이 아니면 반출한다). 원본에 .git이 없으면
  무시 파일을 거를 수 없으므로 반출하지 않고 RuntimeError를 낸다(닫힌 쪽으로 실패).
  심볼릭 링크·정션 같은 reparse point는 따라가지 않는다.
- 대상 폴더의 기존 파일은 지우지 않는다. 원본에 없는 파일은 stale로 보고만 한다. 지울 필요가 있으면 목록을
  사용자에게 보이고, 승인되면 삭제 후보 보관 폴더로 옮긴다(파일처리 규칙).
- 검사는 닫힌 쪽으로 실패한다: 읽을 수 없는 바이너리는 BINARY_OK 확장자가 아니면 위반이다.
- 금지 문자열 원문은 config/release_forbidden_local.txt(git·공개 제외)에만 둔다. 이 파일과 테스트에는 적지 않는다.
- README 블록은 `<!-- BEGIN:<id> -->`와 `<!-- END:<id> -->` 사이다. fill_blocks는 그 사이만 바꾼다(scripts/course/c12_readme.py).
- LIMITS·IMPLICATIONS는 README 한계·시사점 블록과 발표용 탭 ⑦이 글자 그대로 쓰는 명사형 개조식 문장이다(12-06 발표형 개편).
- 표준 라이브러리만 쓴다(md_table은 pandas를 import하지 않고 DataFrame의 columns·itertuples만 쓴다).
"""
from __future__ import annotations

import codecs
import json
import os
import re
import shutil
import stat
import subprocess
import warnings
from pathlib import Path

ALLOW: tuple[str, ...] = (
    'web/**', 'functions/**', 'src/floodrisk/__init__.py', 'src/floodrisk/config.py', 'src/floodrisk/course/*.py',
    'scripts/py.ps1', 'scripts/course/**', 'scripts/panel/0[1-5]_*.py', 'config/project.toml', 'tests/__init__.py',
    'tests/course/**', 'tests/web/**', 'tests/fixtures/web_data/**', 'notebooks/*.py', 'notebooks/*.ipynb',
    'reports/course/**', 'package.json', 'requirements.txt', 'constraints.txt', '.gitattributes',
)

DENY_PATH: tuple[str, ...] = (
    r'(^|/)m\d+[a-z]?_[^/]*\.R$', r'\.R$', r'\.rds$', r'(^|/)\.Rprofile$', r'(^|/)dong_cov/', r'decisions\.md$',
    r'CLAUDE\.md$', r'(^|/)\.claude/', r'^docs/', r'^data/',
    r'^reports/(share|models|audit|proposal|sketch|figures|presentation)/',   # presentation: 쟁점 12
    r'^scripts/(prototype|dong_cov|release)/', r'^scripts/panel/(00|09)_', r'^worker/', r'_local\.', r'(^|/)\.env',
    # 최종 수정 C(보안 I2·m1): .dev.vars와 변형 이름(.dev.vars.production 등), 로컬 wrangler 기록(요청 주소의 키가 평문으로 남는다)
    r'(^|/)\.dev\.vars(\.[^/]*)?$', r'(^|/)\.wrangler/', r'\.(parquet|csv\.gz|zip|tif)$', r'(^|/)(plans?|design)/',
)

OVERLAY = 'public_overlay'
MAX_BYTES = 25 * 2**20                     # Cloudflare Pages 파일당 한도
SKIP_DIRS = frozenset({'.git', '__pycache__'})   # 저장소 메타데이터·바이트코드 캐시는 반출·검사 대상이 아니다
SKIP_SUFFIX = ('.pyc', '.pyo')
BINARY_OK = ('.png', '.jpg', '.jpeg', '.webp', '.ico', '.woff2')   # 내용을 읽지 않고 두는 바이너리(그림·글꼴)
GIT = Path(os.environ.get('LOCALAPPDATA', '')) / 'Programs' / 'portable' / 'git' / 'cmd' / 'git.exe'   # runlog.GIT와 같은 위치

_DENY = tuple(re.compile(p, re.IGNORECASE) for p in DENY_PATH)   # Windows 파일 시스템은 대소문자를 가리지 않는다
# PNU 모양 = 홀로 선 19자리 수. 16진 해시(D10 model_meta.json의 sha256) 안의 숫자 구간과 소수점 뒤 자릿수는 제외한다.
_DIGIT19 = re.compile(r'(?<![\d.A-Za-z])\d{19}(?![\dA-Za-z])')
_UNIT_ID = re.compile(r'\bunit_id\b')
_PNU = re.compile(r'\bpnu\b', re.IGNORECASE)
# 쟁점 10: 사용자 홈·프로젝트 드라이브 경로만 잡는다(C:\Program Files\ 아래는 허용). JSON 이스케이프(\\)와 / 구분도 잡는다.
# 'App[D]ata'는 이 파일이 금지 문자열 검사에 걸리지 않게 쓴 표기다.
_ABS = tuple(re.compile(p, re.IGNORECASE) for p in (r'[A-Za-z]:[\\/]+Users[\\/]', r'D:[\\/]+SNU', r'[\\/]App[D]ata[\\/]'))
# service[_-]?key: 공공데이터포털(기상청 예보) 서비스 키 대입 꼴. 키는 Cloudflare 비밀값·로컬 .dev.vars(반출 금지)에만 둔다
_KEY = re.compile(r'(?i)(api[_-]?key|service[_-]?key|secret|token)\s*[:=]\s*[\'"][^\'"]{12,}')
# Task 1 수정 1회차: 서비스 키의 따옴표 없는 꼴과 JSON 꼴. 요청 주소 전체(…?serviceKey=<키>&…), .dev.vars 꼴 줄(KMA_SERVICE_KEY=<키>),
# {"serviceKey": "<키>"}. 값 = 키 글자(영숫자와 %+/=_-) 20자 이상. 템플릿 글자값 식(serviceKey=${…})은 값이 아니라 뺀다
_SKEY = re.compile(r'(?i)service[_-]?key["\']?\s*[:=]\s*["\']?(?!\$\{)[A-Za-z0-9%+/=_-]{20,}')
_VKEY = re.compile(r'VWORLD(?:_API)?_KEY\s*=\s*[\'"]?[^\s\'"]+')   # 브이월드 키 두 이름. 값이 붙은 줄만(값 없는 안내 줄은 통과)
# 로드뷰 Task 5a: 카카오 지도 JavaScript 키(Cloudflare 환경 변수·로컬 .dev.vars에만). 이름에 값(영숫자 16자 이상)이 붙은 줄만 —
# .dev.vars 꼴(KAKAO_JS_KEY=<값>, 따옴표 있든 없든)·대입·JSON 꼴. README 안내 줄(KAKAO_JS_KEY=<키>)·코드(env.KAKAO_JS_KEY)는 통과
_KKEY = re.compile(r'KAKAO_JS_KEY["\']?\s*[:=]\s*["\']?[0-9A-Za-z]{16,}')
# 로드뷰 Task 5b(5a 검토 이월): 카카오 SDK 주소 꼴(…/sdk.js?appkey=<값>). 화면 기록·콘솔 위반 줄 등에 실린 키를 잡는다.
# 코드의 템플릿 식(appkey=${…})·안내 줄(appkey=<키>)은 값이 아니라 통과
_SDKKEY = re.compile(r'appkey=[0-9A-Za-z]{16,}')
_UNIT_DIRS = ('web/', 'reports/course/')
_UNIT_EXT = ('.json', '.csv', '.geojson')
_BOMS = ((codecs.BOM_UTF32_LE, 'utf-32'), (codecs.BOM_UTF32_BE, 'utf-32'), (codecs.BOM_UTF8, 'utf-8-sig'),
         (codecs.BOM_UTF16_LE, 'utf-16'), (codecs.BOM_UTF16_BE, 'utf-16'))   # UTF-32 LE BOM이 UTF-16 LE BOM으로 시작하므로 먼저 본다


def _glob_re(pattern: str) -> re.Pattern:
    """`**`는 여러 단계, `*`·`?`는 한 단계 안, `[...]`는 문자 집합."""
    out, i = [], 0
    while i < len(pattern):
        if pattern.startswith('**', i):
            out.append('.*'); i += 2
        elif pattern[i] == '*':
            out.append('[^/]*'); i += 1
        elif pattern[i] == '?':
            out.append('[^/]'); i += 1
        elif pattern[i] == '[':
            j = pattern.index(']', i)
            out.append(pattern[i:j + 1]); i = j + 1
        else:
            out.append(re.escape(pattern[i])); i += 1
    return re.compile(''.join(out) + r'\Z')


_ALLOW = tuple(_glob_re(p) for p in ALLOW)


def _base(pattern: str) -> str:
    """패턴에서 와일드카드가 없는 앞쪽 폴더(걷기 시작점)."""
    lead = []
    for s in pattern.split('/')[:-1]:
        if any(c in s for c in '*?['):
            break
        lead.append(s)
    return '/'.join(lead)


def _is_link(p: Path) -> bool:
    """심볼릭 링크·정션·그 밖의 reparse point."""
    try:
        st = os.lstat(p)
    except OSError:
        return False
    return stat.S_ISLNK(st.st_mode) or bool(getattr(st, 'st_file_attributes', 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT)


def _files(root: Path, sub: str = '', links: list[str] | None = None) -> list[str]:
    """root/sub 아래 파일의 root 기준 '/' 상대 경로, 정렬. .git·__pycache__·.pyc는 빼고, 링크는 따라가지 않고 links에 적는다."""
    start = root / sub if sub else root
    rel = lambda p: p.relative_to(root).as_posix()
    if _is_link(start):
        if links is not None:
            links.append(rel(start))
        return []
    out = []
    for d, dirs, names in os.walk(start):
        keep = []
        for x in sorted(dirs):
            if x in SKIP_DIRS:
                continue
            if _is_link(Path(d) / x):
                if links is not None:
                    links.append(rel(Path(d) / x))
                continue
            keep.append(x)
        dirs[:] = keep
        for n in names:
            if n.lower().endswith(SKIP_SUFFIX):
                continue
            p = Path(d) / n
            if _is_link(p):
                if links is not None:
                    links.append(rel(p))
                continue
            out.append(rel(p))
    return sorted(out)


def git_exe() -> str | None:
    """git 실행 파일(포터블 git, 없으면 PATH의 git). 없으면 None."""
    return str(GIT) if GIT.is_file() else shutil.which('git')


def _git_ignored(src: Path, rels: list[str]) -> set[str]:
    """rels 가운데 git이 무시하는 경로. 추적 중인 파일은 무시 대상이 아니다(check-ignore 기본).

    닫힌 쪽으로 실패한다: src에 .git이 없으면(git 작업 폴더가 아니면) 무시 파일을 거를 수 없으므로 RuntimeError.
    """
    if not (src / '.git').exists():
        raise RuntimeError('원본에 .git이 없어 git 무시 파일을 거를 수 없다(git 작업 폴더에서만 반출한다)')
    if not rels:
        return set()
    git = git_exe()
    if git is None:
        raise RuntimeError('git이 없어 무시 파일을 거를 수 없다')
    r = subprocess.run([git, '-C', str(src), 'check-ignore', '-z', '--stdin'],
                       input=('\0'.join(rels) + '\0').encode('utf-8'), capture_output=True)
    if r.returncode not in (0, 1):            # 0: 무시 경로 있음, 1: 없음
        raise RuntimeError(f'git check-ignore 실패(종료 코드 {r.returncode})')
    return {s for s in r.stdout.decode('utf-8').split('\0') if s}


def _no_link_on_path(root: Path, rel: str) -> bool:
    p = root
    for part in rel.split('/'):
        p = p / part
        if _is_link(p):
            return False
    return True


def denied(rel: str) -> bool:
    return any(r.search(rel) for r in _DENY)


def allowed(rel: str) -> bool:
    return any(r.match(rel) for r in _ALLOW)


def load_forbidden(path: Path = Path('config/release_forbidden_local.txt')) -> list[str]:
    """금지 문자열 목록. 빈 줄·# 주석 줄은 건너뛴다. 파일이 없으면 경고하고 빈 목록."""
    path = Path(path)
    if not path.exists():
        warnings.warn(f'{path.name} 없음: 금지 문자열 검사를 하지 않는다', stacklevel=2)
        return []
    lines = (s.strip() for s in path.read_text(encoding='utf-8-sig').splitlines())
    return [s for s in lines if s and not s.startswith('#')]


def export_public(src: Path, dst: Path, dry_run: bool = False,
                  info: dict | None = None) -> tuple[list[str], list[str], list[str]]:
    """허용 목록을 src에서 dst로 복사하고 public_overlay/**를 dst 루트에 덮어쓴다. dst의 파일은 지우지 않는다.

    반환: (copied, denied, stale) — 모두 '/' 상대 경로, 정렬. dry_run이면 쓰지 않고 목록만 낸다.
    info(dict)를 주면 'ignored'(git 무시라 뺀 파일), 'links'(따라가지 않은 링크)를 채운다.
    dst는 이미 있는 폴더여야 하고, src와 서로 포함하지 않아야 한다.
    """
    src, dst = Path(src).resolve(), Path(dst).resolve()
    if dst == src or dst.is_relative_to(src) or src.is_relative_to(dst):
        raise ValueError('반출 대상과 원본 저장소는 서로 포함하지 않아야 한다')
    if not dst.is_dir():
        raise ValueError('반출 대상 폴더가 없다(먼저 만든다)')

    links: list[str] = []
    candidates: set[str] = set()
    for pat in ALLOW:
        if not any(c in pat for c in '*?['):
            p = src / pat
            if _is_link(p):
                links.append(pat)
            elif p.is_file():
                candidates.add(pat)
        elif (src / _base(pat)).is_dir():
            candidates.update(r for r in _files(src, _base(pat), links) if allowed(r))
    overlay = _files(src, OVERLAY, links) if (src / OVERLAY).is_dir() else []

    plan: dict[str, Path] = {}          # dst 상대 경로 → 원본 파일
    refused: list[tuple[str, str]] = []     # (dst 상대 경로, 원본 상대 경로)
    pending: list[tuple[str, str]] = []
    for rel in sorted(candidates):
        (refused if denied(rel) else pending).append((rel, rel))
    for o in overlay:
        rel = o[len(OVERLAY) + 1:]
        if denied(rel):
            refused.append((o, o))
        else:
            pending.append((rel, o))
    ignored = _git_ignored(src, [o for _, o in pending])
    for rel, o in pending:
        if o not in ignored:
            plan[rel] = src / o         # overlay가 뒤에 오므로 같은 경로면 overlay가 이긴다

    dst_links: list[str] = []
    stale = sorted(r for r in _files(dst, '', dst_links) + dst_links if r not in plan)
    if not dry_run:
        bad = [rel for rel in plan if not _no_link_on_path(dst, rel)]
        if bad:
            raise ValueError(f'반출 대상 경로에 링크가 있다: {bad[:3]}')
        for rel, f in plan.items():
            out = dst / rel
            out.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(f, out)
    if info is not None:
        info['ignored'] = sorted(ignored)
        info['links'] = sorted(set(links))
    return sorted(plan), sorted(r for r, _ in refused), stale


# README 한계 블록(+ 근거 없이 정한 설정값 목록)과 발표용 탭 ⑦이 글자 그대로 쓴다(F9 test_limits_match_web). 바꾸면 두 곳이 함께 바뀐다.
# 13번의 34는 reports/course/e3/interaction.json share 0.3424의 round(× 100)이고, apr_year_monotone false라 쉼표 뒤 절을 둔다.
# 분모는 정적 조건(강우 제외)의 SHAP 상호작용 값 전체다(e3.interaction_share: rain60을 뺀 정적 특성 |Φ_jk| 합. 최종 검토 C2, 12-07).
# 화면 v3 Task 5(설계 6.7): 내부 약어(L1·G1 등)는 화면 표기(기준 통계 모형·AI 모형)로 쓴다(web/js/labels.js CODE_RE 검사).
# 곡선 면적은 "포착 곡선 면적"으로 쓴다(Task 5 수정 1회차 판정 R2).
LIMITS: tuple[str, ...] = (
    "강우 값 = 기록 창 안 최대 60분 강우(시간당 최대 강우)",
    "2022년 기록: 남부 6개 구는 가구 신청 기록, 나머지 구는 서울시 조사 기록 · 2025년 기록: 재난지원금·풍수해보험금 접수 기록",
    "학습한 침수 기록의 97.6%가 2022년 한 사건에서 발생",
    "시간당 80mm 초과 강우의 침수 기록 = 2022년 한 사건, 9개 구에서만 발생",
    "2010·2011년 침수흔적도 = 신뢰성 논란이 있는 자료",
    "2025년 결과 일부를 설계 과정(강우 입력의 역할 포함)에서 참고",
    "필지는 가구가 아님 · 반지하 주택 수는 반지하 가구 수가 아님",
    "순위 = 기록과의 연관, 인과를 뜻하지 않음",
    "구 전체 동일 강우: AI 순위가 단순 경사 지수와 구별되지 않거나 낮은 경우 있음(집계 방식에 따라 다름) · 100m 구역 + 실제 강우:"
    " 구별 평균·은평구 제외 기준에서 앞서지만 기록 가중 합계의 상위 20%와 포착 곡선 면적에서는 단순 지수가 앞섬",
    "2025년 검증의 실제 강우 창(8.13 00시–8.14 12시)은 학습 강우 창과 다름",
    "AI 모형 설정 선택과 기준 통계 모형 비교에 같은 교차검증 값 사용",
    "가상 강우 집중, 색 구간, 점검 단계 비율(5·10·20%) 등 일부 설정값 = 문헌·자료 근거 없이 정한 값(목록은 README)",
    "정적 조건 사이 상호작용 = 정적 조건(강우 제외) 해석 귀속의 약 34%, 사용승인 연도의 효과는 한 방향이 아님",
    "건축물대장 = 2026년 10월 기준 → 멸실·공가 건물이 섞여 있을 수 있음",
    "기준 통계 모형(가법 로지스틱)이 구별 평균 기준과 2022년 교차검증에서 AI 모형보다 많이 찾은 경우 있음",
)

# README 시사점 블록과 발표용 탭 ⑦이 글자 그대로 쓴다. 3번 괄호 안 항목은 PRIORITY_NOTICE의 세 항목과 같은 표현이다
# (F0 확인 B3·B7·B11, "주거안전망시스템 현장조사 상위 등급 주택" 포함). 2번 끝 괄호 = 화면 v3 Task 8의 MAUP 한정어(노트북 02:
# 포착률 18/18은 100m 칸이 높지만 무작위 보정 상한 대비로는 11/18, 섞임). 단위 선택 근거 문구는 넣지 않는다(수정 1회차:
# 기록된 근거는 설계 v4 0장 표 서비스 단위 행의 2022 겹밖 비교). 같은 괄호의 "상위 5%는 이력 순서가 앞섬" = 최종 검토 C5(12-07):
# e1 summary 100m 기록 가중 합계 cap05 H2024 0.1766 대 G1 0.1705(60mm 균일)·0.1477(실제 강우)
IMPLICATIONS: tuple[str, ...] = (
    "구 단위 예보만으로는 구 안 순서 정보 없음 → 지형·건축물·과거 침수흔적 조건의 순위로 구 안 순서 보완",
    "동 단위(기록 가중 합계): AI 순서가 과거 이력 순서와 비슷하거나 낮음 · 100m 구역 단위(기록 가중 합계): 상위 10·20%와 포착 곡선 면적에서"
    " 이력 순서보다 많이 찾음 → 100m 구역 순위 산출(상위 5%는 이력 순서가 앞섬, 상한 대비 단위 비교는 섞임)",
    "이 순위: 기존 관리 대상(재해약자·동행파트너 매칭 가구, 침수방지시설 미설치 가구, 주거안전망시스템 현장조사 상위 등급 주택)을"
    " 대체하지 않음 → 그 밖의 구역 순서를 정하는 참고자료",
)


def _md_cell(v) -> str:
    """표 칸 문자열. None·NaN·pd.NA는 빈칸, '|'는 이스케이프, 줄바꿈은 공백."""
    if v is None:
        return ''
    try:
        if v != v:                       # NaN·NaT
            return ''
    except TypeError:                    # pd.NA: bool(NA != NA)가 TypeError
        return ''
    return str(v).replace('|', '\\|').replace('\r', ' ').replace('\n', ' ')


def md_table(df) -> str:
    """DataFrame을 GitHub Markdown 표로. 머리줄·구분줄·행, 끝 줄바꿈 없음. 값은 str()로 쓴다(서식은 호출자가 정한다)."""
    cols = [_md_cell(c) for c in df.columns]
    lines = ['| ' + ' | '.join(cols) + ' |', '|' + '|'.join('---' for _ in cols) + '|']
    lines += ['| ' + ' | '.join(_md_cell(v) for v in row) + ' |' for row in df.itertuples(index=False, name=None)]
    return '\n'.join(lines)


def _marker(kind: str, bid: str) -> str:
    return f'<!-- {kind}:{bid} -->'


def fill_blocks(readme: Path, blocks: dict[str, str]) -> None:
    """readme의 `<!-- BEGIN:<id> -->`와 `<!-- END:<id> -->` 사이를 blocks[id]로 바꾼다. 블록 밖은 바이트 그대로 둔다.

    - 내용 앞뒤 줄바꿈은 하나씩으로 맞춘다. 파일의 줄바꿈(LF·CRLF)을 따른다.
    - id의 BEGIN·END가 없거나, 한 번보다 많거나, END가 BEGIN보다 앞이면 ValueError(파일을 쓰지 않는다).
    """
    readme = Path(readme)
    text = readme.read_bytes().decode('utf-8')
    nl = '\r\n' if '\r\n' in text else '\n'
    for bid, body in blocks.items():
        begin, end = _marker('BEGIN', bid), _marker('END', bid)
        nb, ne = text.count(begin), text.count(end)
        if (nb, ne) != (1, 1):
            raise ValueError(f'README 블록 {bid!r}: BEGIN {nb}개, END {ne}개(각 1개여야 한다)')
        i, j = text.index(begin) + len(begin), text.index(end)
        if j < i:
            raise ValueError(f'README 블록 {bid!r}: END가 BEGIN보다 앞에 있다')
        inner = body.replace('\r\n', '\n').strip('\n').replace('\n', nl)
        text = text[:i] + nl + inner + nl + text[j:]
    readme.write_bytes(text.encode('utf-8'))


def _ipynb_outputs(text: str) -> str:
    try:
        nb = json.loads(text)
    except ValueError:
        return text                      # 읽을 수 없는 노트북은 전체를 본다
    return json.dumps([c.get('outputs', []) for c in nb.get('cells', []) if isinstance(c, dict)], ensure_ascii=False)


def _decode(data: bytes) -> str | None:
    """텍스트면 문자열, 아니면 None. BOM(UTF-8/16/32)과 BOM 없는 UTF-16(번갈아 나오는 NUL)을 텍스트로 읽는다."""
    for bom, enc in _BOMS:
        if data.startswith(bom):
            return data.decode(enc, errors='replace')
    head = data[:8192]
    if b'\0' not in head:
        return data.decode('utf-8', errors='replace')
    n = len(head) // 2
    even, odd = head[0:2 * n:2].count(0), head[1:2 * n:2].count(0)
    if n and odd >= 0.6 * n and even <= 0.05 * n:
        return data.decode('utf-16-le', errors='replace')
    if n and even >= 0.6 * n and odd <= 0.05 * n:
        return data.decode('utf-16-be', errors='replace')
    return None


def _line(text: str, pos: int) -> int:
    return text.count('\n', 0, pos) + 1


def scan_public(dst: Path, forbidden: list[str]) -> list[str]:
    """공개 규칙 위반 목록. 각 줄은 '<규칙>: <경로>[:줄]' 꼴이고 일치한 값(금지 문자열·숫자·키)은 적지 않는다."""
    dst = Path(dst)
    needles = [(i, s) for i, s in enumerate(forbidden, 1) if s.strip()]   # 대소문자 구분 부분 일치
    out: list[str] = []
    links: list[str] = []
    files = _files(dst, '', links)
    out += [f'link: {rel}' for rel in sorted(links)]
    for rel in files:
        f, low = dst / rel, rel.lower()
        if denied(rel):
            out.append(f'forbidden path: {rel}')
        data = f.read_bytes()
        if len(data) >= MAX_BYTES:
            out.append(f'25 MiB: {rel} ({len(data):,} bytes)')
        text = _decode(data)
        if text is None:                      # 바이너리: 경로 이름만 보고, 허용 확장자가 아니면 위반
            if not low.endswith(BINARY_OK):
                out.append(f'binary: {rel}')
            out += [f'forbidden string (item {i}): {rel}' for i, s in needles if s in rel]
            continue

        m = list(_DIGIT19.finditer(text))
        if m:
            out.append(f'19-digit: {rel}:{_line(text, m[0].start())} ({len(m)} matches)')
        if low.endswith('.ipynb'):
            body = _ipynb_outputs(text)
        elif low.startswith(_UNIT_DIRS) and low.endswith(_UNIT_EXT):
            body = text
        else:
            body = ''
        for word, rx in (('unit_id', _UNIT_ID), ('pnu', _PNU)):
            if rx.search(body):
                out.append(f'{word}: {rel}' + (' (output)' if low.endswith('.ipynb') else ''))
        for rx in _ABS:
            hit = rx.search(text)
            if hit:
                out.append(f'absolute path: {rel}:{_line(text, hit.start())}')
                break
        hay = rel + '\n' + text
        out += [f'forbidden string (item {i}): {rel}' for i, s in needles if s in hay]
        for n, line in enumerate(text.splitlines(), 1):
            if _KEY.search(line) or _SKEY.search(line):
                out.append(f'key-like: {rel}:{n}')
            if _VKEY.search(line):
                out.append(f'vworld key: {rel}:{n}')
            if _KKEY.search(line) or _SDKKEY.search(line):
                out.append(f'kakao key: {rel}:{n}')
        if low == 'requirements.txt':
            for n, line in enumerate(text.splitlines(), 1):
                s = line.strip()
                if s and not s.startswith('#') and '==' not in s:   # 판정 R8: 빈 줄·주석 줄은 건너뛴다
                    out.append(f'unpinned: {rel}:{n}')
    return out
