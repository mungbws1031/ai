// 글꼴을 앱 안에 넣기: @fontsource 패키지에서 쓰는 굵기만 골라 ../fonts/ 로 복사하고 fonts.css 하나로 합친다.
// 한국어(번호 조각)·latin·latin-ext 만 남긴다(키릴·베트남어 등은 안 씀). 개발자가 한 번 돌리고 결과를 커밋한다: npm run fonts
import { readFileSync, writeFileSync, copyFileSync, mkdirSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "..", "..", "fonts");
const FAMILIES = [
  { pkg: "noto-sans-kr", weights: [400, 500, 700, 900] },
  { pkg: "fraunces", weights: [500, 600, 700] },
  { pkg: "space-mono", weights: [400, 700] },
];
const KEEP = /-\[\d+\]-|-latin(-ext)?-\d+-normal$/;

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
let css = "/* 앱 안에 넣은 글꼴 (cook/app/scripts/vendor-fonts.mjs 로 만듦, SIL Open Font License) */\n";
for (const { pkg, weights } of FAMILIES) {
  const dir = join(here, "..", "node_modules", "@fontsource", pkg);
  copyFileSync(join(dir, "LICENSE"), join(out, `LICENSE-${pkg}.txt`));
  for (const w of weights) {
    const src = readFileSync(join(dir, `${w}.css`), "utf8");
    for (const m of src.matchAll(/\/\* ([^*]+) \*\/\s*(@font-face \{[^}]+\})/g)) {
      if (!KEEP.test(m[1])) continue;
      const file = m[2].match(/url\(\.\/files\/([^)]+\.woff2)\)/)[1];
      copyFileSync(join(dir, "files", file), join(out, file));
      const face = m[2].replace(/src: [^;]+;/, `src: url(./${file}) format('woff2');`);
      css += `${face}\n`;
    }
  }
}
writeFileSync(join(out, "fonts.css"), css);
console.log("fonts →", out);
