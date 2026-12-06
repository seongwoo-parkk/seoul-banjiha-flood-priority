// 근거 표 HTML(순수 모듈, DOM 없음). evidence 계약의 표 {columns[{key,label,int?}], rows, title?, note?}를 HTML 문자열로 바꾼다.
// 모든 글자(열 이름·칸·제목·주석)는 이스케이프한다. 숫자 칸 표기는 열 단위다(F9): int: true인 열(사건 연도 2025, 동 수 384,
// 구 수 8처럼 세는 값. export._table이 정수 dtype 열에 단다)은 정수를 그대로 쓰고, 나머지 열은 모두 소수 3자리다
// (포착률 1.0 → 1.000, 0 → 0.000. JSON에서 1.0이 정수 1로 읽혀도 열이 실수 열이면 소수로 쓴다).
// 숫자 칸에는 class="num"을 달아 오른쪽 정렬한다(CSS). 빈 값(없음·null)은 빈 칸 <td></td>이다.
// 칸·열 이름은 기본으로 한 줄이고(CSS), 긴 글자(WRAP_AT자 초과)만 class="wrap"을 달아 줄바꿈을 허용한다
// (좁은 표에서 "60mm 균일"·"구 수" 같은 짧은 값이 두 줄로 갈라지지 않게).
// 이 모듈은 표 하나만 만든다. 절별 묶음(<figure class="ev-table" data-ev="…">)은 view_evidence.js가 씌운다.

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const WRAP_AT = 12; // 이 글자 수를 넘는 칸·열 이름만 줄바꿈을 허용한다
const wrapCls = (text) => (text.length > WRAP_AT ? ' class="wrap"' : '');

/** HTML 글자·속성 값 이스케이프. null·undefined는 빈 글자. */
export function esc(v) {
  return v === null || v === undefined ? '' : String(v).replace(/[&<>"']/g, (c) => ESC[c]);
}

/**
 * 칸 값의 화면 표기. 정수 열(isInt)의 정수는 그대로, 그 밖의 유한한 숫자는 소수 3자리, 유한하지 않은 숫자·빈 값은 빈 글자,
 * 나머지는 글자.
 */
export function cellText(v, isInt = false) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) return '';
    return isInt && Number.isInteger(v) ? String(v) : v.toFixed(3);
  }
  return String(v);
}

/**
 * @param {{columns: {key: string, label: string, int?: boolean}[], rows: object[], title?: string, note?: string}} t
 * @returns {string} <div class="table-scroll"><table class="ev">…</table></div>와 주석 문단(note가 있을 때)
 */
export function tableHtml(t) {
  const cols = Array.isArray(t?.columns) ? t.columns : [];
  const rows = Array.isArray(t?.rows) ? t.rows : [];
  const head = cols.map((c) => {
    const label = c?.label === null || c?.label === undefined ? '' : String(c.label);
    return `<th scope="col"${wrapCls(label)}>${esc(label)}</th>`;
  }).join('');
  const body = rows.map((r) => `<tr>${cols.map((c) => {
    const v = r?.[c?.key];
    const raw = cellText(v, c?.int === true);
    if (raw === '') return '<td></td>';
    return typeof v === 'number' ? `<td class="num">${esc(raw)}</td>` : `<td${wrapCls(raw)}>${esc(raw)}</td>`;
  }).join('')}</tr>`).join('');
  const caption = t?.title ? `<caption>${esc(t.title)}</caption>` : '';
  const note = t?.note ? `<p class="note ev-note">${esc(t.note)}</p>` : '';
  return `<div class="table-scroll"><table class="ev">${caption}<thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>${note}`;
}
