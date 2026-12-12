// GET /api/forecast?parts=16&part=0…15: 기상청 단기예보 격자 묶음 하나의 1시간 강수량 최대(앞으로 24시간·1시간 간격 예보 끝까지). 처리는 _lib/kma.js
// waitUntil: 나눠 쓰는 채우기가 시작한 요청의 연결 끊김으로 취소되지 않게 문맥의 waitUntil을 넘긴다(최종 재검토 N1)
import { handleForecast } from '../_lib/kma.js';

export const onRequestGet = (ctx) => handleForecast({
  url: new URL(ctx.request.url), env: ctx.env, fetchFn: fetch, cache: caches.default, now: new Date(),
  waitUntil: (p) => ctx.waitUntil(p),
});
