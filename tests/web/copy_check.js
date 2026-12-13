// 풀이 창 화면 문구 공용 검사(용어 풀이 창 개편 Task 2). glossary.test.js·figures.test.js(와 뒤 작업의 주제 풀이 시험)가 함께 쓴다.
// - CAUSAL: "때문"·인과 단정(예외: 고정 단서 "원인 아님", "인과를 뜻하지 않음")
// - bareAbbr: copy.test.js G5와 같은 표준 약어 규칙(쉬운 이름 뒤 괄호 안에서만). 괄호 밖 약어 목록을 돌려준다
// - wordingProblems(text) → 문제 목록(빈 배열 = 통과): 명사형 개조식(view_evidence.isFormalLine), 팀 내부 코드 없음(labels.INTERNAL_RE),
//   인과 없음, 괄호 밖 약어 없음, "침수 확률"은 "침수 확률 아님" 꼴만, "?" 없음. 숫자 규칙(허용 숫자 목록)은 시험마다 다르므로 각 시험에 둔다
import { isFormalLine } from '../../web/js/view_evidence.js';
import { INTERNAL_RE } from '../../web/js/labels.js';

export const CAUSAL = /때문|원인(?!\s*아님)|인과(?!를 뜻하지 않음)|일으키|초래|야기/;
export const STD_ABBR = /(?<![A-Za-z0-9_-])(PR-AUC|AUC|F1|SHAP|MAUP|LISA|Moran's I|EPSG)(?![A-Za-z0-9_])/g;

/** 괄호 밖에 나온 표준 약어 목록. */
export function bareAbbr(text) {
  return [...text.matchAll(STD_ABBR)].filter((m) => {
    let depth = 0;
    for (let i = 0; i < m.index; i += 1) {
      if (text[i] === '(') depth += 1;
      else if (text[i] === ')') depth = Math.max(0, depth - 1);
    }
    return depth === 0;
  }).map((m) => m[1]);
}

/**
 * @param {string} text 화면 글자 한 줄
 * @returns {string[]} 문제 목록(빈 배열 = 통과)
 */
export function wordingProblems(text) {
  if (typeof text !== 'string' || !text.trim()) return ['empty or not a string'];
  const errs = [];
  if (!isFormalLine(text)) errs.push('not a formal line (isFormalLine)');
  if (INTERNAL_RE.test(text)) errs.push('internal code');
  if (CAUSAL.test(text)) errs.push('causal wording');
  const bare = bareAbbr(text);
  if (bare.length) errs.push(`bare abbreviation: ${bare.join(', ')}`);
  if (text.replaceAll('침수 확률 아님', '').includes('침수 확률')) errs.push('침수 확률 outside "침수 확률 아님"');
  if (/[?？]/.test(text)) errs.push('question mark');
  return errs;
}
