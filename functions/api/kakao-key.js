// GET /api/kakao-key: 카카오 지도 JavaScript 키(브라우저용, 카카오에 등록한 도메인에서만 동작)를 같은 출처 화면에 내려준다. 처리는 _lib/kakao.js
import { handleKakaoKey } from '../_lib/kakao.js';

export const onRequestGet = (ctx) => handleKakaoKey({ env: ctx.env });
