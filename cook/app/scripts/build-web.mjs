// cook/ 의 웹 파일 중 앱에 필요한 것만 cook/app/www/ 로 복사한다.
// (docs/, tests/, sw.js 는 일부러 넣지 않는다.)
import { cpSync, rmSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, "..", "..");
const out = join(here, "..", "www");
const FILES = [
  "index.html",
  "privacy.html",
  "dishes.js",
  "manifest.webmanifest",
  "icon-192.png",
  "icon-512.png",
  "apple-touch-icon.png",
];

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const f of FILES) {
  const from = join(src, f);
  if (!existsSync(from)) throw new Error(`없는 파일: ${from}`);
  cpSync(from, join(out, f));
}
// 글꼴(fonts/)은 폴더째: 앱이 인터넷 없이도 같은 글씨로 보이게
cpSync(join(src, "fonts"), join(out, "fonts"), { recursive: true });
// 첫 화면의 3D 골목도 폴더째
cpSync(join(src, "alley"), join(out, "alley"), { recursive: true });
console.log(`www/ 로 ${FILES.length}개 파일 + fonts/ · alley/ 복사 완료`);
