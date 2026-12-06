"""분석 노트북 변환(D11): `# %%` 셀 형식 .py를 nbformat 4.5 .ipynb로 바꾼다.

- `# %%`로 시작하는 줄이 셀 경계다. `# %% [markdown]`이면 마크다운 셀이고, 줄마다 주석 표시(`# ` 또는 `#`)를 벗긴다.
- 첫 경계 앞에 내용이 있으면 코드 셀로 둔다. 셀 앞뒤의 빈 줄은 버리고, 내용이 없는 셀은 만들지 않는다.
- 셀 id는 순서대로 `cell-00`, `cell-01`, …로 고정한다(다시 만들어도 id가 같아 diff가 작다).
- 파일은 UTF-8, LF로 쓴다(.gitattributes eol=lf). 실행은 scripts/course/c13_build_notebooks.py가 nbclient로 한다.
"""
from __future__ import annotations

import re
from pathlib import Path

import nbformat

KERNELSPEC: dict[str, str] = {"name": "python3", "display_name": "Python 3", "language": "python"}
_MARK = re.compile(r"^# %%(.*)$")
_MARKDOWN = re.compile(r"^\s*\[markdown\]")


def _uncomment(line: str) -> str:
    if line.startswith("# "):
        return line[2:]
    if line.startswith("#"):
        return line[1:]
    return line


def _trim(lines: list[str]) -> str:
    """앞뒤의 빈 줄(공백뿐인 줄 포함)을 버리고 줄바꿈으로 잇는다."""
    i, j = 0, len(lines)
    while i < j and not lines[i].strip():
        i += 1
    while j > i and not lines[j - 1].strip():
        j -= 1
    return "\n".join(lines[i:j])


def split_cells(text: str) -> list[tuple[str, str]]:
    """(종류, 원문) 목록. 종류는 'markdown' 또는 'code'."""
    cells: list[tuple[str, str]] = []
    kind, buf = "code", []
    for line in [*text.splitlines(), "# %%"]:                     # 끝에 경계를 하나 더해 마지막 셀을 닫는다
        m = _MARK.match(line)
        if not m:
            buf.append(line)
            continue
        src = _trim([_uncomment(s) for s in buf] if kind == "markdown" else buf)
        if src:
            cells.append((kind, src))
        kind, buf = ("markdown" if _MARKDOWN.match(m.group(1)) else "code"), []
    return cells


def py_to_ipynb(src: Path, dst: Path) -> dict:
    """src(`# %%` 셀 형식 .py)를 출력 없는 노트북으로 바꿔 dst에 쓰고 그 노트북(dict)을 돌려준다."""
    text = Path(src).read_text(encoding="utf-8-sig")
    nb = nbformat.v4.new_notebook(metadata={"kernelspec": dict(KERNELSPEC), "language_info": {"name": "python"}})
    for i, (kind, source) in enumerate(split_cells(text)):
        new = nbformat.v4.new_markdown_cell if kind == "markdown" else nbformat.v4.new_code_cell
        nb.cells.append(new(source, id=f"cell-{i:02d}"))
    nb.nbformat, nb.nbformat_minor = 4, 5
    nbformat.validate(nb)
    write_ipynb(nb, dst)
    return nb


def merge_adjacent_streams(nb: dict) -> dict:
    """코드 셀마다 바로 이어진 같은 이름의 stream 출력을 하나로 합친다(nb를 고쳐 돌려준다).

    커널이 print 출력을 몇 조각으로 보낼지는 실행 시점에 따라 달라진다. 이어진 조각만 합치므로 그림·표와의
    순서는 그대로다(nbclient의 coalesce_streams는 떨어진 조각도 합쳐 순서가 바뀐다).
    """
    for cell in nb["cells"]:
        if cell.get("cell_type") != "code":
            continue
        merged: list = []
        for o in cell.get("outputs", []):
            if o.get("output_type") != "stream":
                merged.append(o)
                continue
            text = o["text"] if isinstance(o["text"], str) else "".join(o["text"])
            prev = merged[-1] if merged else None
            if prev is not None and prev.get("output_type") == "stream" and prev.get("name") == o.get("name"):
                prev["text"] += text
            else:
                merged.append({**o, "text": text})
        cell["outputs"] = merged
    return nb


def write_ipynb(nb: dict, dst: Path) -> Path:
    """노트북을 UTF-8·LF로 쓴다(nbformat.writes: 들여쓰기 1, 키 정렬, 끝 줄바꿈 하나)."""
    dst = Path(dst)
    dst.parent.mkdir(parents=True, exist_ok=True)
    text = nbformat.writes(nbformat.from_dict(nb)).rstrip("\n") + "\n"
    dst.write_bytes(text.encode("utf-8"))
    return dst
