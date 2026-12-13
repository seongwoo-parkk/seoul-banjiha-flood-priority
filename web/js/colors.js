// 지도 색 구간과 지도 선 색(순수 모듈, DOM·Leaflet 없음). 지도에 쓰는 색 상수는 이 파일에만 둔다(띠·글자 같은 페이지 색은 css/main.css).
// 구간 경계는 임시값(근거 없음. README 한계 절에 "임시값"으로 적는다). 각 구간은 아래 경계를 포함한다(경계값은 위 구간).
// 색은 ColorBrewer 배색이다(값은 QGIS 4.2.1 qgis_core.dll에 든 ColorBrewer 표와 대조).
//
// 위험도(화면 ③ 동 지도·화면 ④ 100m 구역 지도): Blues 한 색상 순차 6단계. 색이 진할수록 위험이 높다("진한 곳부터 점검").
// - ColorBrewer Blues-7 배열의 2–7단계다(가장 밝은 1단계 #eff3ff는 뺐다). 구간 경계·구간 판정은 앞의 발산형·Oranges 때와 같다.
//   평균보다 낮은 쪽을 따로 해석하게 하는 발산형(PuOr)을 쓰지 않는다. 낮은 쪽의 해석이 할 일(점검 순서)을 바꾸지 않기 때문이다.
//   화면 v3(2026-12-07, 명세 §6.2)에서 Oranges-7 2–7단계를 Blues로 바꿨다(위험·순위 = 파랑, 강우 = 보라, 기록 = 빨강).
// - dataviz 순서형 검사(validate_palette.js "#c6dbef,#9ecae1,#6baed6,#4292c6,#2171b5,#084594" --mode light --ordinal, 2026-12-07):
//   밝기 단조, 이웃 ΔL 0.06 이상, 한 색상(색상 폭 27°) 통과.
//   가장 밝은 0.5 미만 구간(#c6dbef)은 흰 바탕 대비 1.42:1로 기준 2:1에 못 미친다(검사기 FAIL은 이 항목 하나). 동·구역마다 경계선을 긋고,
//   범례에 글자 라벨(높음·낮음과 배수 구간)을 달며, ③ 순위 표와 ④ 구역 말풍선으로 값을 글자로 보여 보완한다.
// 강우(화면 ③ 강우 분포 보기): Purples 한 색상 순차 6단계(ColorBrewer Purples-6 배열 그대로). 진할수록 비가 많다.
// - 화면 v3(2026-12-07)에서 Blues-6을 Purples-6으로 바꿨다. 위험 파랑과 같은 색상에 두 뜻을 싣지 않기 위해서다
//   (HSL 색상: 위험 파랑 200.6–213.9°, 강우 보라 238.1–266.0°, 가장 가까운 쌍 #084594·#bcbddc 24.3°. format.test 'hues apart').
// - dataviz 순서형 검사(validate_palette.js "#f2f0f7,#dadaeb,#bcbddc,#9e9ac8,#756bb1,#54278f" --mode light --ordinal, 2026-12-07):
//   밝기 단조, 이웃 ΔL 0.06 이상, 한 색상(색상 폭 15°) 통과.
//   가장 밝은 30mm 미만 구간(#f2f0f7)은 흰 바탕 대비 1.13:1로 기준 2:1에 못 미친다(검사기 FAIL은 이 항목 하나). 100m 구역마다
//   회색 경계선을 긋고(map.js CELL_BASE) 범례에 mm 구간 글자를 달아 보완한다.
// 구간은 화면에 표기한 값(format.round1, 소수 1자리)으로 정한다. 그래서 "0.8배"로 표기한 동은 언제나 0.8–1.25 구간 색이고,
// "30.0mm"로 표기한 동은 30–50mm 구간 색이다(표기 1.2배는 1.25 미만, 1.3배는 1.25 이상).
// 값이 숫자가 아니면(NaN·Infinity·빈 값) 구간에 넣지 않고 자료 없음 색을 준다.
import { round1, isContractRecord, MASK_RANGE, MASKED } from './format.js';

export const RR_BREAKS = [0.5, 0.8, 1.25, 2, 3];
export const RR_COLORS = ['#c6dbef', '#9ecae1', '#6baed6', '#4292c6', '#2171b5', '#084594'];

export const RAIN_BREAKS = [30, 50, 70, 90, 110];
export const RAIN_COLORS = ['#f2f0f7', '#dadaeb', '#bcbddc', '#9e9ac8', '#756bb1', '#54278f'];

// ColorBrewer Greys. 위 12색과의 색차(OKLab ΔE×100, Machado 2009 심각도 1.0, validate_palette.js validate()로 두 색씩 계산, 2026-12-07):
// 위험도 Blues 6색과 정상 시각 최소 10.2(#6baed6), 적색맹·녹색맹 모의 최소 8.6(#4292c6). 강우 Purples 6색과 정상 시각 최소 7.4,
// 적색맹·녹색맹 모의 최소 6.9(둘 다 #9e9ac8). 화면 v3 전(Oranges·Blues, 12색 모두 9 이상)보다 가깝다.
// 자료 없음 회색은 값이 숫자가 아닐 때만 쓴다. ③에서 순위를 매기지 못하면 모든 칸이 이 회색이라 단계 색과 한 지도에 함께 나오지 않고,
// 공개 칸 자료(web/data/cells, 12,184칸)에는 강우 값이 숫자가 아닌 칸이 없어 강우 분포 보기에도 나오지 않는다(2026-12-07 확인).
export const NO_DATA_COLOR = '#969696';

// 점검 단계(화면 ③ 100m 구역 지도, F12): 위 Blues(RR_COLORS)에서 고른 3단계. 최우선이 가장 진하다. 색은 점검 범위 선택과 무관하게 고정이다.
// - Blues-7의 4·6·7단계(RR_COLORS[2]·[4]·[5])다. 한 단계씩 건너뛰어 이웃 단계의 밝기 차를 넓혔다(화면 v3 전에는 Oranges-7의 같은 단계).
// - dataviz 순서형 검사(validate_palette.js "#6baed6,#2171b5,#084594" --mode light --ordinal, 2026-12-07): 밝기 단조, 이웃 ΔL 0.06 이상,
//   가장 밝은 차순위 #6baed6 흰 바탕 대비 2.43:1(기준 2:1), 한 색상(색상 폭 22°) 모두 통과.
// - 그 외(TIER_OTHER_COLOR)는 ColorBrewer Greys의 연한 회색으로 바탕에 가깝게 둔다(흰 바탕 대비 1.41:1). 자료 없음 회색(#969696)보다 밝다.
//   같은 검사기 --pairs all로 그 외·3단계·자료 없음 다섯 색을 함께 보면 적색맹·녹색맹 모의 최소 ΔE 9.0, 정상 시각 최소 10.2이고
//   둘 다 자료 없음 회색과 차순위 #6baed6 쌍이다(정상 시각 기준 15 FAIL. 두 색은 위 NO_DATA_COLOR 주석대로 한 지도에 함께 나오지 않는다).
//   그 외 회색과 3단계만 보면 정상 시각 최소 18.7, 적색맹·녹색맹 모의 최소 15.2(#6baed6)다. 나머지 FAIL은 범주형 기준이라 생기는 것이다:
//   회색 두 색의 밝기 띠·채도(무채색), #084594 밝기 띠(L 0.406, 띠 0.43–0.78, 가장 진한 단계), #6baed6 채도(C 0.09, 바닥 0.10).
//   모든 구역에 경계선을 긋고 범례에 단계 이름을 적어 보완한다.
export const TIER_COLORS = Object.freeze({ t1: '#084594', t2: '#2171b5', t3: '#6baed6' });
export const TIER_OTHER_COLOR = '#d9d9d9';
// 그 외 칸 테두리(map.CELL_OTHER_LINE, 1px). ColorBrewer Greys #737373. 옅은 배경지도(main.css, 화면 v3 당시 흑백)의 회색 건물·숲과 그 외 채움이 비슷해
// ④처럼 칸이 큰 지도에서 그 외 칸이 바탕에 묻혔다(화면 v3 시각 검토 Important 1). 채움 #d9d9d9 대비 3.36:1, 흰 바탕 대비 4.74:1
// (validate_palette.js contrast(), 2026-12-07). 단계 칸(파랑)에는 달지 않고, 강우 분포 보기에서도 뺀다(view_scenario.rainStyle).
export const TIER_OTHER_LINE_COLOR = '#737373';

// 관측 기록 수(화면 ① 구별 기록 지도): Reds 순차 5단계 배열 그대로(QGIS 4.2.1 qgis_core.dll "Reds-5"와 대조).
// 구간은 0 · 1–4 · 5–49 · 50–499 · 500 이상이다. "1–4"는 계약의 가림 값 그대로 한 구간이다.
// - dataviz 순서형 검사(validateOrdinal): 밝기 단조, 이웃 ΔL 0.06 이상, 한 색상(색상 폭 20°) 통과.
//   가장 밝은 0 구간(#fee5d9)은 흰 바탕 대비 1.21:1로 기준 2:1에 못 미친다. 0건은 "없음"이라 바탕에 가깝게 두고,
//   모든 구에 경계선과 값 표기(구 이름·기록 수)를 달아 보완한다.
// - "가림"과 계약 밖 값은 NO_DATA_COLOR(회색)다. 회색과 각 구간의 색차(OKLab ΔE×100): 정상 시각 최소 17.7,
//   적색맹·녹색맹 모의 최소 10.4(목표 8 이상).
export const RECORD_COLORS = ['#fee5d9', '#fcae91', '#fb6a4a', '#de2d26', '#a50f15'];
export const RECORD_BREAKS = [50, 500]; // 5 이상 정수의 구간 경계(5–49 · 50–499 · 500 이상)

// 지도 선 색(map.js). 배경 타일이 없어도 경계가 읽히도록 동 경계는 #666(Task 18 브리프 값), 구 경계와 가상 호우 원은 더 진하게,
// ③ 점검 범위 안 구역·④ 먼저 볼 구역 테두리는 검정이다. 검은 테두리는 흰 바깥선(HALO_LINE_COLOR) 위에 겹쳐 그려
// 가장 진한 채움(#084594) 위에서도 보이게 한다. 채움 색(위 구간 색)과 달리 값을 나타내지 않는다.
export const DONG_LINE_COLOR = '#666';
export const GU_LINE_COLOR = '#222';
export const STORM_LINE_COLOR = '#222';
export const PRIO_LINE_COLOR = '#000';
export const HALO_LINE_COLOR = '#fff';
// ③ 구역 상세를 연 구역 선(화면 v3 Task 4 수정 1회차): 브이월드 강조색(main.css --vw-point와 같은 값). 파랑 단계·검은 범위 선·회색 경계와
// 색상이 겹치지 않아 진한 구역들 사이에서도 고른 구역이 보인다. 값을 나타내지 않는다
export const SELECTED_LINE_COLOR = '#FF6600';

// 값이 넘은 경계 수 = 구간 번호(0–5).
function classOf(v, breaks) {
  let k = 0;
  while (k < breaks.length && v >= breaks[k]) k += 1;
  return k;
}

export function rrColor(rr) {
  return Number.isFinite(rr) ? RR_COLORS[classOf(round1(rr), RR_BREAKS)] : NO_DATA_COLOR;
}

export function rainColor(mm) {
  return Number.isFinite(mm) ? RAIN_COLORS[classOf(round1(mm), RAIN_BREAKS)] : NO_DATA_COLOR;
}

/**
 * 관측 기록 값의 구간 번호: 0 → 0, "1–4" → 1, 5–49 → 2, 50–499 → 3, 500 이상 → 4.
 * "가림"과 계약 밖 값(1–4 정수, 음수, 소수, 다른 대시, 빈 값 등)은 -1이다(format.fmtRecord처럼 가림 쪽으로 실패).
 */
export function recordClass(v) {
  if (!isContractRecord(v) || v === MASKED) return -1;
  if (v === 0) return 0;
  if (v === MASK_RANGE) return 1;
  return 2 + classOf(v, RECORD_BREAKS); // 5 이상 정수
}

export function recordColor(v) {
  const k = recordClass(v);
  return k < 0 ? NO_DATA_COLOR : RECORD_COLORS[k];
}
