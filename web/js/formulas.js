// 풀이 창 수식(용어 풀이 창 개편 Task 1, 계획 감사 A·B). 수식 하나 = { ml: 수식 상자의 식(<math display="block">), legend: 범례 한 줄 }.
// 범례 = [기호, 글] 목록: 기호는 조판한 속성 없는 <math>(inline), 글은 쉬운 한국어 구절. 화면에는 "기호 = 글"을 " · "로 이어 한 줄로 쓴다
// (glossary.js glossaryHtml). 기호가 없는 항목 [null, 글]은 글만 쓴다(검토 M3: 한국어 낱말을 기호 쪽 mtext에 넣지 않는다).
// 첨자·모자·윗줄은 기호 쪽에서 조판하므로 글에는 날 글자 "_"·"^"가 없다.
// - 늘임 표시 stretchy="true"는 윗줄(mathml.bar)에만 쓴다(main.css 윗줄 대체 규칙의 약속, tests/web/mathml.test.js FORMULAS 불변식 시험).
//   주제 풀이 식에도 늘이는 모자·화살표를 쓰지 않는다(hat은 늘이지 않음)
// - glossary.js가 용어 항목의 산출 방식 칸 끝에 넣고, 주제 풀이(Task 3, topics.js)는 topic* 식을 핵심 수식 칸에 넣는다. 용어와 같은 식은 같은
//   상수를 다시 쓴다(AI 학습 첫 식 = lgbmParts의 식, 공간분석 넷째 식 = moranGlobal의 식. 범례만 주제 풀이 꼴). 이 모듈은 mathml.js만 import한다
//   (glossary.js·topics.js와 순환 없음)
// - 범례 글은 화면 문구 규칙(명사형 개조식·허용 숫자·괄호 안 약어·인과 단정 없음)을 받는다(tests/web/glossary.test.js lines())
// - 조판 목표(LaTeX)는 식마다 주석. 근거: auc·cv = selection.json "층(gu × wave) 안 AUC 평균"(단순 평균), shap = e3.py TreeExplainer 로그 오즈,
//   zone-share = why.py:3–10(조합의 v는 구 평균 대신 필지 값 D_ij를 넣은 경우, why.py:7–8), lgbm = models.py 상호작용 제약 [[0],[1..6]]·단조
//   [1,0,…](나무 합은 계단 함수라 미분 대신 단조 부등식), logit = models.py:33–54(자연 3차 스플라인 + 선형), capture = metrics.py,
//   perm = e3.py(repeats 5), moran = e6.py:6–10·80–93·112–117(esda: z = 잔차 − 평균, 국지 값 = (n−1)·z_i·Σ_j w_ij z_j ÷ Σ_j z_j²)
// - 보통 괄호(LaTeX "(")는 늘이지 않는다(stretchy="false": 모자·첨자가 있는 안 내용에 맞춰 괄호가 커지지 않게). \bigl( · \bigl[ 꼴만
//   늘이는 괄호이고, 안 내용과 한 mrow로 묶어 같은 줄의 분수·합 높이까지 커지지 않게 한다
// 모듈 최상위에서 DOM을 건드리지 않는다(node에서 import한다: tests/web/glossary.test.js).
import { mi, mn, mo, mtext, row, sub, sup, subsup, frac, sqrt, hat, bar, under, underover, block, inline, space } from './mathml.js';

/** 수식 하나: ml + 범례([기호 또는 null, 글] …). 모두 얼린다. */
const formula = (ml, ...legend) => Object.freeze({ ml, legend: Object.freeze(legend.map(([sym, text]) => Object.freeze([sym, text]))) });

const THIN = space('0.17em'); // 함수 이름 뒤 좁은 틈(\,)
const QQUAD = space('2em'); // 두 식 사이(\qquad)
const subs = (base, ...idx) => sub(mi(base), idx.length > 1 ? row(...idx.map(mi)) : mi(idx[0])); // w_{ij}
const subn = (base, n) => sub(mi(base), mn(n)); // φ_0
const FIXED = Object.freeze({ stretchy: 'false' });
const paren = (...xs) => row(mo('(', FIXED), ...xs, mo(')', FIXED)); // (…)
const bigParen = (...xs) => row(mo('('), ...xs, mo(')')); // \bigl( … \bigr)
const big = (op, k, hi) => underover(mo(op), row(mi(k), mo('='), mn('1')), hi); // ∑_{k=1}^{hi}
const sumUnder = (lo) => under(mo('∑'), lo); // ∑_{lo}
const sumIn = (set) => sumUnder(row(mi('t'), mo('∈'), subs('T', set))); // ∑_{t∈T_set}
const AUC_BAR = bar(mi('AUC'));
const P_HAT_I = sub(hat(mi('p')), mi('i'));
const PSI_UK = subs('ψ', 'u', 'k');
const V_U = subs('V', 'u');
const V_U0 = subsup(mi('V'), mi('u'), mi('∅'));
const ABS_S = row(mo('|'), mi('S'), mo('|'));
const SET_K = row(mo('{'), mi('k'), mo('}'));
const SUM_I = sumUnder(mi('i'));
const SUM_J = sumUnder(mi('j'));
const R_PRIME = sup(mi('r'), mo('′'));
const U_PRIME = sup(mi('u'), mo('′'));
const pBar = (idx) => sub(bar(mi('p')), idx); // \bar p_{idx}
const DIST_M2 = subsup(mi('d'), row(mi('i'), mi('s')), row(mo('−'), mn('2'))); // d_{is}^{-2}

// 용어와 주제 풀이가 함께 쓰는 식(같은 상수)
// \operatorname{logit}\hat p_i = f_R(r_i) + f_S(\mathbf{x}_i), \qquad r \le r' \Rightarrow f_R(r) \le f_R(r')
const LGBM_PARTS = block(mi('logit'), THIN, P_HAT_I, mo('='), subs('f', 'R'), paren(subs('r', 'i')), mo('+'), subs('f', 'S'), paren(subs('𝐱', 'i')), mo(','),
  QQUAD, mi('r'), mo('≤'), R_PRIME, mo('⇒'), subs('f', 'R'), paren(mi('r')), mo('≤'), subs('f', 'R'), paren(R_PRIME));
// I = \frac{n}{S_0}\,\frac{\sum_i\sum_j w_{ij} z_i z_j}{\sum_i z_i^2}
const MORAN_GLOBAL = block(mi('I'), mo('='), frac(mi('n'), subn('S', '0')), THIN,
  frac(row(SUM_I, SUM_J, subs('w', 'i', 'j'), subs('z', 'i'), subs('z', 'j')), row(SUM_I, subsup(mi('z'), mi('i'), mn('2')))));

/** 이름 → 수식. */
export const FORMULAS = Object.freeze({
  // \mathrm{AUC} = P(\hat s_i > \hat s_j \mid y_i = 1,\ y_j = 0)
  aucPair: formula(
    block(mi('AUC'), mo('='), mi('P'), paren(sub(hat(mi('s')), mi('i')), mo('>'), sub(hat(mi('s')), mi('j')), mo('∣'),
      subs('y', 'i'), mo('='), mn('1'), mo(','), THIN, subs('y', 'j'), mo('='), mn('0'))),
    [inline(hat(mi('s'))), '예측 점수'], [inline(mi('y')), '기록 여부(있음·없음)'], [inline(mi('i'), mo('·'), mi('j')), '기록 있는 필지·없는 필지'],
    [null, '동점 쌍 = 절반으로 계산'],
  ),
  // \overline{\mathrm{AUC}} = \frac{1}{K}\sum_{k=1}^{K}\mathrm{AUC}_k
  aucMean: formula(
    block(AUC_BAR, mo('='), frac(mn('1'), mi('K')), big('∑', 'k', mi('K')), subs('AUC', 'k')),
    [inline(mi('k')), '구·호우 칸'], [inline(mi('K')), '칸 수'],
  ),
  // \operatorname{logit}\hat p_i = \phi_0 + \sum_{k=1}^{7}\phi_{ik}
  shap: formula(
    block(mi('logit'), THIN, P_HAT_I, mo('='), subn('φ', '0'), mo('+'), big('∑', 'k', mn('7')), subs('φ', 'i', 'k')),
    [inline(subn('φ', '0')), '기준값'], [inline(subs('φ', 'i', 'k')), '필지 i의 조건 k 몫(입력 7개)'],
  ),
  // \ln\frac{V_u}{V_u^{\varnothing}} = \sum_{k=1}^{6}\psi_{uk}
  zoneLog: formula(
    block(mi('ln'), THIN, frac(V_U, V_U0), mo('='), big('∑', 'k', mn('6')), PSI_UK),
    [inline(V_U), '구역 값'], [inline(V_U0), '조건 몫이 모두 구 평균인 경우의 값'],
  ),
  // \frac{V_u}{V_u^{\varnothing}} = \prod_{k=1}^{6} e^{\psi_{uk}}
  zoneProduct: formula(
    block(frac(V_U, V_U0), mo('='), big('∏', 'k', mn('6')), sup(mi('e'), PSI_UK)),
    [inline(sup(mi('e'), PSI_UK)), '조건별 ×배'],
  ),
  // \psi_{uk} = \sum_{S \subseteq \mathcal{C}\setminus\{k\}} \frac{|S|!\,(6-|S|-1)!}{6!}\,\bigl[v_u(S\cup\{k\}) - v_u(S)\bigr]
  // (조건 집합 = 𝒞 U+1D49E: K는 같은 창 묶음의 auc·cv 범례에서 "칸 수", 검토 M5)
  zoneShapley: formula(
    block(PSI_UK, mo('='), sumUnder(row(mi('S'), mo('⊆'), mi('𝒞'), mo('∖'), SET_K)),
      frac(row(ABS_S, mo('!'), THIN, paren(mn('6'), mo('−'), ABS_S, mo('−'), mn('1')), mo('!')), row(mn('6'), mo('!'))), THIN,
      row(mo('['), subs('v', 'u'), paren(mi('S'), mo('∪'), SET_K), mo('−'), subs('v', 'u'), paren(mi('S')), mo(']'))),
    [inline(mi('S')), '구 평균 대신 필지 값을 반영한 조건 집합'], [inline(mi('𝒞')), '고정 조건 6개 집합'],
    [inline(subs('v', 'u'), paren(mi('S'))), '그때 구역 값의 로그(섀플리 규칙)'],
  ),
  // \operatorname{logit}\hat p_i = f_R(r_i) + f_S(\mathbf{x}_i), \qquad r \le r' \Rightarrow f_R(r) \le f_R(r')(LGBM_PARTS, 주제 풀이 AI 학습 첫 식과 같은 상수)
  lgbmParts: formula(
    LGBM_PARTS,
    [inline(mi('r')), '시간당 최대 강우'], [inline(mi('𝐱')), '고정 조건 6개'],
  ),
  // f_R = \sum_{t\in T_R} h_t, \qquad f_S = \sum_{t\in T_S} h_t
  lgbmTrees: formula(
    block(subs('f', 'R'), mo('='), sumIn('R'), subs('h', 't'), mo(','), QQUAD, subs('f', 'S'), mo('='), sumIn('S'), subs('h', 't')),
    [inline(mi('h')), '결정 나무'], [inline(subs('T', 'R'), mo('·'), subs('T', 'S')), '강우만 활용하는 나무·고정 조건만 활용하는 나무'],
  ),
  // \operatorname{logit} p_i = \beta_0 + s(r_i) + \sum_{k=1}^{6}\beta_k x_{ik}
  logit: formula(
    block(mi('logit'), THIN, subs('p', 'i'), mo('='), subn('β', '0'), mo('+'), mi('s'), paren(subs('r', 'i')), mo('+'), big('∑', 'k', mn('6')),
      subs('β', 'k'), subs('x', 'i', 'k')),
    [inline(mi('s')), '강우의 자연 삼차 스플라인 곡선'], [inline(mi('β')), '조건별 직선 효과'],
  ),
  // \overline{\mathrm{AUC}}_{\mathrm{CV}} = \frac{1}{K}\sum_{k=1}^{K}\mathrm{AUC}_k\bigl(\hat f^{(-b(k))}\bigr)
  cv: formula(
    block(sub(AUC_BAR, mi('CV')), mo('='), frac(mn('1'), mi('K')), big('∑', 'k', mi('K')), subs('AUC', 'k'),
      bigParen(sup(hat(mi('f')), paren(row(mo('−'), mi('b')), paren(mi('k')))))),
    [inline(mi('b'), paren(mi('k'))), '칸 k의 구가 속한 묶음'], [inline(sup(hat(mi('f')), paren(row(mo('−'), mi('b'))))), '묶음 b를 제외하고 학습한 모형'],
  ),
  // C(q) = \frac{\sum_{u\in T_q} R_u}{\sum_{u} R_u}
  capture: formula(
    block(mi('C'), paren(mi('q')), mo('='),
      frac(row(sumUnder(row(mi('u'), mo('∈'), subs('T', 'q'))), subs('R', 'u')), row(sumUnder(mi('u')), subs('R', 'u')))),
    [inline(subs('T', 'q')), '순위대로 반지하 주택 누적 비율 q까지의 단위'], [inline(mi('R')), '단위의 기록 수'], [inline(mi('q')), '5·10·20%'],
  ),
  // \Delta_G = \overline{\mathrm{AUC}} - \frac{1}{5}\sum_{b=1}^{5}\overline{\mathrm{AUC}}^{(\pi_b G)}
  perm: formula(
    block(subs('Δ', 'G'), mo('='), AUC_BAR, mo('−'), frac(mn('1'), mn('5')), big('∑', 'b', mn('5')), sup(AUC_BAR, paren(subs('π', 'b'), mi('G')))),
    [inline(mi('G')), '조건 묶음'], [inline(subs('π', 'b')), 'b번째 무작위 치환(5회 반복)'],
  ),
  // r_d = \frac{o_d - k_g E_d}{\sqrt{k_g E_d}}
  moranResidual: formula(
    block(subs('r', 'd'), mo('='), frac(row(subs('o', 'd'), mo('−'), subs('k', 'g'), subs('E', 'd')), sqrt(row(subs('k', 'g'), subs('E', 'd'))))),
    [inline(subs('r', 'd')), '동별 잔차'], [inline(mi('o')), '동 기록 수'], [inline(mi('E')), '동 예측 합'],
    [inline(subs('k', 'g')), '구마다 기록 합에 맞춘 보정 계수'],
  ),
  // I = \frac{n}{S_0}\,\frac{\sum_i\sum_j w_{ij} z_i z_j}{\sum_i z_i^2}(MORAN_GLOBAL, 주제 풀이 공간분석 넷째 식과 같은 상수)
  moranGlobal: formula(
    MORAN_GLOBAL,
    [inline(subs('z', 'i'), mo('='), subs('r', 'i'), mo('−'), bar(mi('r'))), '잔차와 잔차 평균의 차이'],
    [inline(mi('w')), '이웃 가중(경계·꼭짓점을 맞댄 동, 행 표준화)'], [inline(subn('S', '0')), '가중 합'], [inline(mi('n')), '동 수'],
  ),
  // I_i = \frac{(n-1)\, z_i \sum_j w_{ij} z_j}{\sum_j z_j^2}
  moranLocal: formula(
    block(subs('I', 'i'), mo('='),
      frac(row(paren(mi('n'), mo('−'), mn('1')), THIN, subs('z', 'i'), SUM_J, subs('w', 'i', 'j'), subs('z', 'j')), row(SUM_J, subsup(mi('z'), mi('j'), mn('2'))))),
    [inline(subs('I', 'i')), '동 i의 국지 공간 군집 값'], [inline(mi('n')), '동 수'],
  ),

  // ---- 주제 풀이(Task 3, topics.js 핵심 수식 칸). 범례 글 = 브리프 글자 그대로 ----
  // 사용 데이터: y_{i,t} = 𝟙\bigl[\,c_i \in F_t\,\bigr](늘이는 대괄호는 안 내용과 한 mrow)
  topicLabel: formula(
    block(sub(mi('y'), row(mi('i'), mo(','), mi('t'))), mo('='), mi('𝟙'), row(mo('['), THIN, subs('c', 'i'), mo('∈'), subs('F', 't'), THIN, mo(']'))),
    [inline(subs('c', 'i')), '필지 i의 대표점(가장 큰 건물)'], [inline(subs('F', 't')), 't년 침수흔적도 주택 기록 도형'],
    [inline(mi('𝟙'), row(mo('['), mo('⋅'), mo(']'))), '도형 안이면 1, 밖이면 0'],
  ),
  // 지표 ①: \bar p_u(r) = \frac{1}{N_u}\sum_{i\in u}\hat p_i(r)
  topicZoneMean: formula(
    block(pBar(mi('u')), paren(mi('r')), mo('='), frac(mn('1'), subs('N', 'u')), sumUnder(row(mi('i'), mo('∈'), mi('u'))), P_HAT_I, paren(mi('r'))),
    [inline(mi('u')), '100m 구역'], [inline(subs('N', 'u')), '구역 반지하 주택 필지 수'], [inline(P_HAT_I, paren(mi('r'))), '강우 r에서 필지 i의 예측값'],
  ),
  // 지표 ②: V_u(r) = \frac{\bar p_u(r)}{\bar p_{\text{서울}}(60)}
  topicZoneValue: formula(
    block(V_U, paren(mi('r')), mo('='), frac(row(pBar(mi('u')), paren(mi('r'))), row(pBar(mtext('서울')), paren(mn('60'))))),
    [inline(V_U), '구역 값(서울 평균 = 1)'], [inline(pBar(mtext('서울')), paren(mn('60'))), '서울 전체 필지 평균(60mm 균일)'],
  ),
  // 지표 ③: b_u = \frac{\sum_{u' \prec u} N_{u'}}{\sum_{u'\in g} N_{u'}}
  topicCumShare: formula(
    block(subs('b', 'u'), mo('='), frac(row(sumUnder(row(U_PRIME, mo('≺'), mi('u'))), sub(mi('N'), U_PRIME)),
      row(sumUnder(row(U_PRIME, mo('∈'), mi('g'))), sub(mi('N'), U_PRIME)))),
    [inline(U_PRIME, mo('≺'), mi('u')), '같은 구 g에서 u보다 앞 순위 구역'],
    [inline(subs('b', 'u')), '앞선 누적 비율(5·10·20% 미만인 첫 단계 = 최우선·우선·차순위)'],
  ),
  // 지표 ④: RR_d(s) = \frac{\bar p_d(s)}{\bar p_g(s)}
  topicDongRR: formula(
    block(subs('RR', 'd'), paren(mi('s')), mo('='), frac(row(pBar(mi('d')), paren(mi('s'))), row(pBar(mi('g')), paren(mi('s'))))),
    [inline(subs('RR', 'd')), '구 안 상대 위험(동 지표 카드, 구 평균 = 1)'], [inline(mi('d')), '행정동'], [inline(mi('s')), '선택 강우 시나리오'],
  ),
  // 공간분석 ①: \Delta h_u = \bar h_u - \frac{1}{|B_u|}\sum_{v\in B_u}\bar h_v
  topicRelElev: formula(
    block(mi('Δ'), subs('h', 'u'), mo('='), sub(bar(mi('h')), mi('u')), mo('−'), frac(mn('1'), row(mo('|'), subs('B', 'u'), mo('|'))),
      sumUnder(row(mi('v'), mo('∈'), subs('B', 'u'))), sub(bar(mi('h')), mi('v'))),
    [inline(bar(mi('h'))), '100m 구역 평균 고도'], [inline(subs('B', 'u')), '중심 거리 500m 안 이웃 구역(자기 제외)'],
  ),
  // 공간분석 ②: d_i = \min_{F\in\mathcal F}\operatorname{dist}(c_i, F)(𝓕 = 필기체 F U+2131 ℱ)
  topicTraceDist: formula(
    block(subs('d', 'i'), mo('='), under(mi('min'), row(mi('F'), mo('∈'), mi('ℱ'))), THIN, mi('dist'), paren(subs('c', 'i'), mo(','), mi('F'))),
    [inline(subs('c', 'i')), '필지 대표점'], [inline(mi('ℱ')), '2010·2011년 침수흔적 도형'],
    [inline(mi('ln'), paren(mn('1'), mo('+'), subs('d', 'i'))), '모형 입력값'],
  ),
  // 공간분석 ③: r_i = \frac{\sum_s d_{is}^{-2} R_s}{\sum_s d_{is}^{-2}}
  topicIdw: formula(
    block(subs('r', 'i'), mo('='), frac(row(sumUnder(mi('s')), DIST_M2, subs('R', 's')), row(sumUnder(mi('s')), DIST_M2))),
    [inline(mi('s')), '강우량계'], [inline(subs('d', 'i', 's')), '대표점과 강우량계 거리'], [inline(subs('R', 's')), '기록 창 안 최대 60분 강우'],
  ),
  // 공간분석 ④ = moran ②와 같은 식(MORAN_GLOBAL), 범례만 주제 풀이 꼴
  topicMoran: formula(
    MORAN_GLOBAL,
    [inline(subs('z', 'i')), '동별 잔차의 평균 편차'], [inline(subs('w', 'i', 'j')), '이웃 가중(행 표준화)'], [inline(subn('S', '0')), '가중 합'],
  ),
  // AI 학습 ① = lgbm ①과 같은 식(LGBM_PARTS), 범례만 주제 풀이 꼴
  topicLgbm: formula(
    LGBM_PARTS,
    [inline(mi('r')), '시간당 최대 강우'], [inline(mi('𝐱')), '고정 조건 6개'], [inline(subs('f', 'R'), mo(','), subs('f', 'S')), '강우 나무 합, 고정 조건 나무 합'],
  ),
  // AI 학습 ②: \theta^{*} = \operatorname*{arg\,max}_{\theta}\ \frac{1}{K}\sum_{k=1}^{K}\mathrm{AUC}_k(\theta)(\ = 0.33em 틈)
  topicSelect: formula(
    block(sup(mi('θ'), mo('∗')), mo('='), under(row(mi('arg'), THIN, mi('max')), mi('θ')), space('0.33em'), frac(mn('1'), mi('K')), big('∑', 'k', mi('K')),
      subs('AUC', 'k'), paren(mi('θ'))),
    [inline(mi('θ')), '설정(잎 수 · 최소 표본 · 나무 수)'], [inline(mi('k')), '구·호우 칸(기록 30건 이상, 14개)'], [inline(mi('K')), '칸 수'],
    [null, '검증 구 예측의 강우 = 60mm 고정'],
  ),
});
