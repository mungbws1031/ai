// 배포된 서버에 유튜브 링크를 넣어 결과를 한 줄씩 본다(샘플 품질 확인용). 키는 필요 없다.
// 사용: npm run try -- https://jeonjahyeo-recipe.<이름>.workers.dev/api/recipe <링크1> <링크2> …
// 링크마다 다른 기기 번호를 써서 기기당 하루 한도(10번)에 걸리지 않게 한다(전체 한도 300번에는 센다).
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";

export function tryDeviceId() {
  return "try-" + randomUUID();
}

async function main() {
const [api, ...links] = process.argv.slice(2);
if (!api || !links.length) {
  console.log("사용: npm run try -- <서버주소/api/recipe> <유튜브링크…>");
  process.exitCode = 1;
  return;
}
for (const url of links) {
  try {
    const res = await fetch(api, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "https://localhost", "X-Device-Id": tryDeviceId() },
      body: JSON.stringify({ url }),
    });
    const b = await res.json();
    if (b.ok) console.log(`✅ ${url}\n   ${b.name} (${b.servings}인분) / 재료 ${b.ingredients.length}개 / 단계 ${b.steps.length}개${b.warnings.length ? " / ⚠ " + b.warnings.join(" · ") : ""}`);
    else console.log(`❌ ${url}\n   ${res.status} ${b.reason}`);
  } catch (e) {
    console.log(`❌ ${url}\n   ${e.message}`);
  }
}
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
