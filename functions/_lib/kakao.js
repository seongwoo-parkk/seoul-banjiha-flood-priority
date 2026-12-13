// 카카오 지도 JavaScript 키 전달(Cloudflare Pages Functions, 로드뷰 Task 5a). 순수 핸들러(Node 시험).
// - 키는 서버 환경 변수 KAKAO_JS_KEY(Cloudflare 환경 변수, 로컬 .dev.vars)에만 있다. 저장소·화면 코드에 적지 않는다.
// - 이 키는 브라우저에서 쓰도록 만든 키다(카카오 SDK 주소에 들어가 브라우저 통신에 보임, 카카오에 등록한 도메인에서만 동작).
//   그래서 응답 본문으로 내려주되 같은 출처 화면만 쓰게 CORS 헤더를 달지 않는다.
// - 키가 없거나 형식(영숫자 16자 이상) 밖이면 503 고정 문장(no-store). 오류 본문·로그에 키 값을 넣지 않는다(kma.js와 같은 꼴).
// - Pages Functions 응답에는 web/_headers가 붙지 않으므로 X-Content-Type-Options를 여기서 단다.

const KEY_FORM = /^[0-9A-Za-z]{16,}$/;
export const KAKAO_MSG = Object.freeze({ noKey: '로드뷰 키가 설정되지 않음' });
const JSON_TYPE = 'application/json; charset=utf-8';
const KEY_CACHE = 'private, max-age=3600';                   // 브라우저만 1시간(공유 캐시에 두지 않음)

const reply = (body, status, cacheControl) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': JSON_TYPE, 'Cache-Control': cacheControl, 'X-Content-Type-Options': 'nosniff' },
});

/** GET /api/kakao-key → 200 {key}(private, max-age=3600) 또는 503 {error}(no-store). env = Pages Functions 문맥의 env. */
export function handleKakaoKey({ env }) {
  const key = env?.KAKAO_JS_KEY;
  if (typeof key !== 'string' || !KEY_FORM.test(key)) return reply({ error: KAKAO_MSG.noKey }, 503, 'no-store');
  return reply({ key }, 200, KEY_CACHE);
}
