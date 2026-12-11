// 배포된 서버에 유튜브 링크를 넣어 결과를 한 줄씩 본다(샘플 품질 확인용). 키는 필요 없다.
// 사용: npm run try -- https://jeonjahyeo-recipe.<이름>.workers.dev/api/recipe <링크1> <링크2> …
const [api, ...links] = process.argv.slice(2);
if (!api || !links.length) {
  console.log("사용: npm run try -- <서버주소/api/recipe> <유튜브링크…>");
  process.exit(1);
}
for (const url of links) {
  try {
    const res = await fetch(api, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "https://localhost", "X-Device-Id": "try-script-000000" },
      body: JSON.stringify({ url }),
    });
    const b = await res.json();
    if (b.ok) console.log(`✅ ${url}\n   ${b.name} (${b.servings}인분) / 재료 ${b.ingredients.length}개 / 단계 ${b.steps.length}개${b.warnings.length ? " / ⚠ " + b.warnings.join(" · ") : ""}`);
    else console.log(`❌ ${url}\n   ${res.status} ${b.reason}`);
  } catch (e) {
    console.log(`❌ ${url}\n   ${e.message}`);
  }
}
