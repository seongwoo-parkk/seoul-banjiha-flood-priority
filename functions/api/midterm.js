// GET /api/midterm: 기상청 중기육상예보(서울·인천·경기)의 오늘 기준 4–7일 뒤 오전·오후 강수확률·날씨. 처리는 _lib/kma.js
// waitUntil: 나눠 쓰는 채우기가 시작한 요청의 연결 끊김으로 취소되지 않게 문맥의 waitUntil을 넘긴다(최종 재검토 N1)
import { handleMidterm } from '../_lib/kma.js';

export const onRequestGet = (ctx) => handleMidterm({
  url: new URL(ctx.request.url), env: ctx.env, fetchFn: fetch, cache: caches.default, now: new Date(),
  waitUntil: (p) => ctx.waitUntil(p),
});
