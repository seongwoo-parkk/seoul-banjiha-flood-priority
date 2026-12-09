// 시험 도우미: 공개 저장소 파일 찾기(시험 파일이 아니다. node --test "tests/web/*.test.js"가 고르지 않는다).
// 공개 저장소 = c10 공개 반출본. 허용 목록 파일 위에 public_overlay/(README.md·LICENSE·DATA_LICENSE.md)가 저장소 뿌리로 덮인다.
// 그래서 이 저장소에서는 public_overlay/<경로>를, 공개 저장소(public_overlay/ 폴더가 없다)에서는 뿌리의 <경로>를 읽는다.
// 공개 저장소에서도 도는 시험(tests/web/**는 반출된다)은 public_overlay/ 경로를 직접 읽지 말고 이 도우미를 쓴다.
import { existsSync, readFileSync } from 'node:fs';

export const repoRoot = new URL('../../', import.meta.url);

/** 공개 저장소 파일의 URL: public_overlay/<path>가 있으면 그것, 없으면 뿌리의 <path>. 둘 다 없으면 null. */
export const publicFile = (path) => [`public_overlay/${path}`, path].map((p) => new URL(p, repoRoot)).find((u) => existsSync(u)) ?? null;

/** 공개 저장소 파일의 글자(UTF-8). 파일이 없으면 던진다. */
export function readPublic(path) {
  const url = publicFile(path);
  if (!url) throw new Error(`missing public file: ${path}`);
  return readFileSync(url, 'utf8');
}
