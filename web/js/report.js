// 담당자 탭 문안(순수 모듈, DOM·Leaflet 없음).
// 구역 문안·구 점검 계획 문안·주민센터 목록(TSV)의 글자를 만든다. 고정 문장은 Global Constraints 원문 그대로다.
// 담당자 탭 금지어(점수·위험도·확률 등)를 쓰지 않는다. 예외는 RANK_BASIS 안의 고정 문구 "침수 확률 아님"이다.
import { WHY_TEXT } from './why.js';

export const RANK_BASIS = '지형·건축물 조건과 2010·2011년 침수흔적 거리로 학습한 AI 모형의 구 내 상대 순위(학습 자료 2020–2024 침수흔적도, 대부분 2022.8 호우, 침수 확률 아님)';
export const PRIORITY_NOTICE = '재해약자·동행파트너 매칭 가구, 침수방지시설 미설치 가구, 주거안전망시스템 현장조사 상위 등급 주택은 이 순위와 무관하게 우선 대응';
// 2010·2011년 침수흔적도에 붙이는 단서
export const TRACE_CAVEAT = '신뢰성 논란이 있는 자료';

export const FIELD_CHECKS = ['물막이판·역류방지기 설치·작동', '거주자 연락처 확인·대피 요령 안내', '자력 대피 곤란자 여부 → 동행파트너·돌봄 연계', '침수방지시설 설치 신청 안내'];
// 구 점검 계획 문안의 현장 확인 항목 줄(FIELD_CHECKS를 줄인 꼴)
const PLAN_FIELD_CHECKS = '물막이판·역류방지기, 거주자 연락·대피 안내, 자력 대피 곤란자 연계, 침수방지시설 신청 안내';

// 문안의 수는 화면과 같이 천 단위 쉼표로 쓴다(1,178. F16). 목록 TSV(dongListTsv)는 표 계산용이라 숫자 그대로다
const fmtN = (n) => n.toLocaleString('ko-KR');

// 구역명. 도로명은 법정동이 있을 때만 쓴다(F10 자료에는 법정동 없이 도로명만 있는 칸이 없다).
export function zoneTitle({ road, bjd, hdong }) {
  if (road && bjd) return `${road} 일원 (${bjd})`;
  if (bjd) return `${bjd} 일원`;
  return `${hdong} 일원`;
}

// 주변 500m 대비 높낮이(elev_m, m)
export function elevText(e) {
  if (e < 0) return `주변 500m 대비 ${-e}m 낮음`;
  if (e > 0) return `주변 500m 대비 ${e}m 높음`;
  return '주변 500m와 비슷함';
}

// 문안의 강우 시나리오 줄(시나리오 이름만, 화면 v3 §6.3)
export function scenarioLine(name) {
  return `※ 강우 시나리오 적용(${name})`;
}

// 구역 문안. info(cell_info 항목)가 없으면 구역 조건 줄을, units가 없으면 세대 수를 뺀다. scenario는 rainScenarioName 값(없으면 null)이다.
// why는 색 근거 값(why.whyReportText, 설명 Task 3): 있으면 점검 단계 줄 다음에 "색 근거(×1 정의): …" 한 줄(카드 행 순서와 같다)
export function zoneReport({ gu, road, bjd, hdong, tierLabel, rank, total, info, elevPct, n_p4, units, scenario, why = null }) {
  let head;
  if (road && bjd) head = `□ ${gu} ${road} 일원(${bjd}, 관할 ${hdong})`;
  else if (bjd) head = `□ ${gu} ${bjd} 일원(관할 ${hdong})`;
  else head = `□ ${gu} ${hdong} 일원(관할 ${hdong})`;
  const lines = [head];
  if (scenario) lines.push(` ${scenarioLine(scenario)}`);
  lines.push(` - 점검 단계: ${tierLabel}(구 내 ${fmtN(total)}개 구역 중 ${fmtN(rank)}위)`);
  if (why) lines.push(` - ${WHY_TEXT.title}(${WHY_TEXT.base}): ${why}`);
  if (info) {
    lines.push(` - 구역 조건: ${elevText(info.elev_m)}(구 내 낮은 순 상위 ${elevPct}%), 경사 ${info.slope_deg.toFixed(1)}°, 사용승인 ${info.apr_year}년`);
  }
  const unitsText = Number.isFinite(units) ? `, 해당 건물 전체 ${fmtN(units)}세대` : '';
  lines.push(` - 거주 현황: 반지하 주택 ${fmtN(n_p4)}곳(필지 기준)${unitsText}`);
  lines.push(` - 순위 기준: ${RANK_BASIS}`);
  return lines.join('\n');
}

// 구 점검 계획 문안. byDong은 주어진 순서대로 쓰고, 범위 안 구역이 없는 동(cells 0)은 뺀다. 작성일 자리는 비워 둔다.
export function guPlanReport({ gu, budgetLabel, nCells, nP4, byDong, scenario }) {
  const lines = [`□ ${gu} 반지하 침수 사전 점검 계획 (○○○○.○○.○○ 작성)`];
  if (scenario) lines.push(` ${scenarioLine(scenario)}`);
  lines.push(` ○ 점검 범위: 점검 순위 ${budgetLabel} ${fmtN(nCells)}개 구역(반지하 주택 ${fmtN(nP4)}곳, 필지 기준)`);
  lines.push(` ○ 기존 관리 대상: ${PRIORITY_NOTICE}(내부 대장 기준)`);
  const dongs = byDong.filter((d) => d.cells > 0).map((d) => `${d.hdong} ${fmtN(d.cells)}개 구역`);
  lines.push(` ○ 동별 대상: ${dongs.join(', ')}`);
  lines.push(` ○ 순위 기준: ${RANK_BASIS}`);
  lines.push(` ○ 현장 확인 항목: ${PLAN_FIELD_CHECKS}`);
  return lines.join('\n');
}

// TSV 필드: 탭·줄바꿈(CRLF는 하나로)을 공백으로 바꾼다
const tsvField = (v) => String(v).replace(/\r\n|[\t\r\n]/g, ' ');

// 주민센터 목록(TSV, 머리줄 포함, 줄은 '\n'으로 잇는다)
export function dongListTsv(rows) {
  const head = ['관할 주민센터', '구역명', '단계', '구 내 순위', '반지하 주택 수'].join('\t');
  const body = rows.map((r) => [`${r.hdong} 주민센터`, r.title, r.tierLabel, r.rank, r.n_p4].map(tsvField).join('\t'));
  return [head, ...body].join('\n');
}
