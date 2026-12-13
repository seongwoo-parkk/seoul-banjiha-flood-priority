// 담당자 탭 문안 순수 모듈(report.js) 시험(F11).
// 고정 문장(RANK_BASIS·PRIORITY_NOTICE·TRACE_CAVEAT), 현장 확인 항목, 구역명·지형 표기, 구역 문안·구 점검 계획 문안의
// 정확한 글자, 주민센터 목록 TSV를 본다. 문안에는 담당자 탭 금지어가 없어야 한다(예외: "침수 확률 아님").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  RANK_BASIS, PRIORITY_NOTICE, TRACE_CAVEAT, FIELD_CHECKS, zoneTitle, elevText, scenarioLine, zoneReport, guPlanReport, dongListTsv,
} from '../../web/js/report.js';

test('fixed sentences are the Global Constraints text verbatim', () => {
  assert.equal(RANK_BASIS, '지형·건축물 조건과 2010·2011년 침수흔적 거리로 학습한 AI 모형의 구 내 상대 순위(학습 자료 2020–2024 침수흔적도, 대부분 2022.8 호우, 침수 확률 아님)');
  assert.equal(PRIORITY_NOTICE, '재해약자·동행파트너 매칭 가구, 침수방지시설 미설치 가구, 주거안전망시스템 현장조사 상위 등급 주택은 이 순위와 무관하게 우선 대응');
  assert.equal(TRACE_CAVEAT, '신뢰성 논란이 있는 자료');
  assert.deepEqual(FIELD_CHECKS, ['물막이판·역류방지기 설치·작동', '거주자 연락처 확인·대피 요령 안내', '자력 대피 곤란자 여부 → 동행파트너·돌봄 연계', '침수방지시설 설치 신청 안내']);
});

test('elevText and zoneTitle cases', () => {
  assert.equal(elevText(-3), '주변 500m 대비 3m 낮음'); assert.equal(elevText(0), '주변 500m와 비슷함');
  assert.equal(elevText(4), '주변 500m 대비 4m 높음');
  assert.equal(zoneTitle({ road: null, bjd: null, hdong: '갈현1동' }), '갈현1동 일원');
  assert.equal(zoneTitle({ road: '통일로85길', bjd: '갈현동', hdong: '갈현1동' }), '통일로85길 일원 (갈현동)');
  assert.equal(zoneTitle({ road: null, bjd: '갈현동', hdong: '갈현1동' }), '갈현동 일원');
});

// 문안 줄은 시나리오 이름만 적는다(화면 v3 §6.3: ", 실제 예보 아님" 삭제)
test('scenarioLine', () => {
  assert.equal(scenarioLine('가상 강우 집중'), '※ 강우 시나리오 적용(가상 강우 집중)');
  assert.equal(scenarioLine('과거 호우 재현 2025.8.13'), '※ 강우 시나리오 적용(과거 호우 재현 2025.8.13)');
});

test('zoneReport: exact text with and without info, units and scenario', () => {
  // 도로명·법정동 있음, 구역 조건 있음, 세대 수 있음, 강우 시나리오 적용
  assert.equal(zoneReport({
    gu: '은평구', road: '통일로85길', bjd: '갈현동', hdong: '갈현1동', tierLabel: '최우선', rank: 3, total: 412,
    info: { road: '통일로85길', bjd: '갈현동', units: 48, elev_m: -3, slope_deg: 2, apr_year: 1989 }, elevPct: 10, n_p4: 12, units: 48,
    scenario: '과거 호우 재현 2022.8.8',
  }), [
    '□ 은평구 통일로85길 일원(갈현동, 관할 갈현1동)',
    ' ※ 강우 시나리오 적용(과거 호우 재현 2022.8.8)',
    ' - 점검 단계: 최우선(구 내 412개 구역 중 3위)',
    ' - 구역 조건: 주변 500m 대비 3m 낮음(구 내 낮은 순 상위 10%), 경사 2.0°, 사용승인 1989년',
    ' - 거주 현황: 반지하 주택 12곳(필지 기준), 해당 건물 전체 48세대',
    ' - 순위 기준: 지형·건축물 조건과 2010·2011년 침수흔적 거리로 학습한 AI 모형의 구 내 상대 순위(학습 자료 2020–2024 침수흔적도, 대부분 2022.8 호우, 침수 확률 아님)',
  ].join('\n'));
  // 법정동만, 구역 조건 없음(적재 실패), 세대 수 없음, 강우 미적용
  assert.equal(zoneReport({
    gu: '은평구', road: null, bjd: '갈현동', hdong: '갈현1동', tierLabel: '우선', rank: 30, total: 412,
    info: null, elevPct: null, n_p4: 7, units: null, scenario: null,
  }), [
    '□ 은평구 갈현동 일원(관할 갈현1동)',
    ' - 점검 단계: 우선(구 내 412개 구역 중 30위)',
    ' - 거주 현황: 반지하 주택 7곳(필지 기준)',
    ` - 순위 기준: ${RANK_BASIS}`,
  ].join('\n'));
  // 도로명·법정동 없음, 높은 곳, 경사 소수 1자리, 가상 강우 집중
  assert.equal(zoneReport({
    gu: '중구', road: null, bjd: null, hdong: '중림동', tierLabel: '차순위', rank: 41, total: 120,
    info: { elev_m: 4, slope_deg: 12.34, apr_year: 1995 }, elevPct: 85, n_p4: 5, units: 9, scenario: '가상 강우 집중',
  }), [
    '□ 중구 중림동 일원(관할 중림동)',
    ' ※ 강우 시나리오 적용(가상 강우 집중)',
    ' - 점검 단계: 차순위(구 내 120개 구역 중 41위)',
    ' - 구역 조건: 주변 500m 대비 4m 높음(구 내 낮은 순 상위 85%), 경사 12.3°, 사용승인 1995년',
    ' - 거주 현황: 반지하 주택 5곳(필지 기준), 해당 건물 전체 9세대',
    ` - 순위 기준: ${RANK_BASIS}`,
  ].join('\n'));
});

test('guPlanReport: exact text, dongs with zero cells left out', () => {
  const plan = {
    gu: '은평구', budgetLabel: '상위 10%', nCells: 25, nP4: 210,
    byDong: [{ hdong: '응암3동', cells: 13 }, { hdong: '불광2동', cells: 0 }, { hdong: '갈현1동', cells: 12 }], scenario: null,
  };
  const body = [
    ' ○ 점검 범위: 점검 순위 상위 10% 25개 구역(반지하 주택 210곳, 필지 기준)',
    ' ○ 기존 관리 대상: 재해약자·동행파트너 매칭 가구, 침수방지시설 미설치 가구, 주거안전망시스템 현장조사 상위 등급 주택은 이 순위와 무관하게 우선 대응(내부 대장 기준)',
    ' ○ 동별 대상: 응암3동 13개 구역, 갈현1동 12개 구역',
    ` ○ 순위 기준: ${RANK_BASIS}`,
    ' ○ 현장 확인 항목: 물막이판·역류방지기, 거주자 연락·대피 안내, 자력 대피 곤란자 연계, 침수방지시설 신청 안내',
  ];
  assert.equal(guPlanReport(plan), ['□ 은평구 반지하 침수 사전 점검 계획 (○○○○.○○.○○ 작성)', ...body].join('\n'));
  assert.equal(guPlanReport({ ...plan, scenario: '과거 호우 재현 2025.8.13' }),
    ['□ 은평구 반지하 침수 사전 점검 계획 (○○○○.○○.○○ 작성)', ' ※ 강우 시나리오 적용(과거 호우 재현 2025.8.13)', ...body].join('\n'));
});

// 문안의 수는 화면과 같이 천 단위 쉼표로 쓴다(F13 검토 이월 → F16: 화면 1,178곳 vs 문안 1178곳). 목록 TSV는 숫자 그대로다
test('report texts write counts with thousands separators; the TSV keeps plain numbers', () => {
  const plan = guPlanReport({ gu: '은평구', budgetLabel: '우선까지', nCells: 1082, nP4: 1178,
    byDong: [{ hdong: '응암3동', cells: 1012 }, { hdong: '갈현1동', cells: 70 }], scenario: null });
  assert.ok(plan.includes(' ○ 점검 범위: 점검 순위 우선까지 1,082개 구역(반지하 주택 1,178곳, 필지 기준)\n'), plan);
  assert.ok(plan.includes(' ○ 동별 대상: 응암3동 1,012개 구역, 갈현1동 70개 구역\n'), plan);
  const zone = zoneReport({ gu: '은평구', road: null, bjd: '갈현동', hdong: '갈현1동', tierLabel: '최우선', rank: 1001, total: 1234,
    info: null, elevPct: null, n_p4: 1500, units: 2000, scenario: null });
  assert.ok(zone.includes(' - 점검 단계: 최우선(구 내 1,234개 구역 중 1,001위)'), zone);
  assert.ok(zone.includes(' - 거주 현황: 반지하 주택 1,500곳(필지 기준), 해당 건물 전체 2,000세대'), zone);
  assert.equal(dongListTsv([{ hdong: '갈현1동', title: '갈현동 일원', tierLabel: '최우선', rank: 1001, n_p4: 1500 }]).split('\n')[1],
    '갈현1동 주민센터\t갈현동 일원\t최우선\t1001\t1500');
});

test('dongListTsv: header, 주민센터 suffix, tabs in fields become spaces', () => {
  const head = '관할 주민센터\t구역명\t단계\t구 내 순위\t반지하 주택 수';
  assert.equal(dongListTsv([]), head);
  assert.equal(dongListTsv([
    { hdong: '갈현1동', title: '통일로85길 일원 (갈현동)', tierLabel: '최우선', rank: 1, n_p4: 12 },
    { hdong: '불광\t2동', title: '줄\n바꿈\r\n구역\t끝', tierLabel: '우선', rank: 2, n_p4: 7 },
  ]), [
    head,
    '갈현1동 주민센터\t통일로85길 일원 (갈현동)\t최우선\t1\t12',
    '불광 2동 주민센터\t줄 바꿈 구역 끝\t우선\t2\t7',
  ].join('\n'));
});

// 설명 Task 3: 구역 문안에 "색 근거" 한 줄(점검 단계 줄 다음, 카드 행 순서와 같다). 값은 why.whyReportText(조건 6개 몫 |몫| 큰 순 ×값,
// 강우 시나리오면 강우 몫, 곱). why가 없으면(구판 자료·받기 실패) 줄이 없다
const WHY_TEXT_LINE = '경사 ×2.3 · 2010·2011년 침수흔적 거리 ×1.9 · 상대 고도 ×1.5 · 사용승인 연도 ×1.2 · 지상 층수 비슷 · 세대 수 비슷 → 모두 곱하면 ×7.2';
const WHY_TEXT_RAIN = '경사 ×2.3 · 2010·2011년 침수흔적 거리 ×1.9 · 상대 고도 ×1.5 · 사용승인 연도 ×1.2 · 지상 층수 비슷 · 세대 수 비슷 · '
  + '강우 몫(구 전체 강우 변화 대비) ×0.4 → 모두 곱하면 ×2.8 = 조건·강우 몫이 모두 구 평균인 경우 대비 이 구역 값';
test('zoneReport: the color basis line goes right after the tier line, only when given', () => {
  const args = { gu: '은평구', road: '통일로85길', bjd: '갈현동', hdong: '갈현1동', tierLabel: '최우선', rank: 3, total: 412,
    info: { elev_m: -3, slope_deg: 2, apr_year: 1989 }, elevPct: 10, n_p4: 12, units: 48, scenario: '과거 호우 재현 2025.8.13' };
  assert.deepEqual(zoneReport({ ...args, why: WHY_TEXT_LINE }).split('\n'), [
    '□ 은평구 통일로85길 일원(갈현동, 관할 갈현1동)',
    ' ※ 강우 시나리오 적용(과거 호우 재현 2025.8.13)',
    ' - 점검 단계: 최우선(구 내 412개 구역 중 3위)',
    ` - 색 근거(×1 = 조건 몫이 모두 구 평균인 경우): ${WHY_TEXT_LINE}`,
    ' - 구역 조건: 주변 500m 대비 3m 낮음(구 내 낮은 순 상위 10%), 경사 2.0°, 사용승인 1989년',
    ' - 거주 현황: 반지하 주택 12곳(필지 기준), 해당 건물 전체 48세대',
    ` - 순위 기준: ${RANK_BASIS}`,
  ]);
  for (const why of [undefined, null, '']) assert.ok(!zoneReport({ ...args, why }).includes('색 근거'), String(why));
  assert.equal(zoneReport({ ...args, why: null }), zoneReport(args));
  // 강우 시나리오가 순위에 반영된 값(Ruling 18): 강우 몫 이름과 곱 줄 기준을 화면 그대로 쓴다
  assert.equal(zoneReport({ ...args, why: WHY_TEXT_RAIN }).split('\n')[3], ` - 색 근거(×1 = 조건 몫이 모두 구 평균인 경우): ${WHY_TEXT_RAIN}`);
});

// 담당자 탭 문구 규칙(Global Constraints): 금지어가 없어야 한다. 예외는 고정 문구 "침수 확률 아님"과 계획이 정한 색 근거 구절
// "×1 = 조건 몫이 모두 구 평균인 경우"(줄 머리), "조건·강우 몫이 모두 구 평균인 경우 대비 이 구역 값"(강우 시나리오 곱, Ruling 18)
// (copy.test OFFICIAL_EXCEPTIONS와 같은 글자)
const BANNED = ['점수', '구 평균', '서울 평균', '배수', '위험도', '상대 위험', '확률', '모형값', '조건 유사도', '영향도'];
test('report text has no official-tab banned words', () => {
  const texts = [
    zoneReport({ gu: '은평구', road: '통일로85길', bjd: '갈현동', hdong: '갈현1동', tierLabel: '최우선', rank: 1, total: 9,
      info: { elev_m: -1, slope_deg: 1, apr_year: 1990 }, elevPct: 5, n_p4: 5, units: 10, scenario: '가상 강우 집중' }),
    zoneReport({ gu: '은평구', road: null, bjd: '갈현동', hdong: '갈현1동', tierLabel: '최우선', rank: 1, total: 9,
      info: null, elevPct: null, n_p4: 5, units: null, scenario: null, why: WHY_TEXT_LINE }),
    zoneReport({ gu: '은평구', road: null, bjd: '갈현동', hdong: '갈현1동', tierLabel: '최우선', rank: 1, total: 9,
      info: null, elevPct: null, n_p4: 5, units: null, scenario: '과거 호우 재현 2025.8.13', why: WHY_TEXT_RAIN }),
    guPlanReport({ gu: '은평구', budgetLabel: '상위 5%', nCells: 1, nP4: 5, byDong: [{ hdong: '갈현1동', cells: 1 }], scenario: '가상 강우 집중' }),
    dongListTsv([{ hdong: '갈현1동', title: '갈현동 일원', tierLabel: '최우선', rank: 1, n_p4: 5 }]),
    PRIORITY_NOTICE, TRACE_CAVEAT, ...FIELD_CHECKS,
  ];
  for (const t of texts) {
    const s = t.replaceAll('침수 확률 아님', '').replaceAll('×1 = 조건 몫이 모두 구 평균인 경우', '')
      .replaceAll('조건·강우 몫이 모두 구 평균인 경우 대비 이 구역 값', '');
    for (const w of BANNED) assert.ok(!s.includes(w), `${w} in ${JSON.stringify(t)}`);
    assert.doesNotMatch(s, /평균의 [\d.]+배/);
  }
});
