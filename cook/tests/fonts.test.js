const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { loadPlaywright, pageUrl } = require("./helpers");

const ROOT = path.join(__dirname, "..");
const isFontHost = u => /fonts\.(googleapis|gstatic)\.com/.test(u);

async function withPage(rel, fn) {
  const pw = loadPlaywright();
  const browser = await pw.chromium.launch();
  try {
    const page = await (await browser.newContext(pw.devices["Pixel 7"])).newPage();
    const urls = [];
    page.on("request", r => urls.push(r.url()));
    await page.goto(pageUrl(rel));
    await page.evaluate(() => document.fonts.ready);
    await fn(page, urls);
  } finally { await browser.close(); }
}

test("외부 글꼴 요청 없음 (index·privacy)", async () => {
  for (const rel of ["index.html", "privacy.html"]) await withPage(rel, async (page, urls) => {
    assert.deepStrictEqual(urls.filter(isFontHost), [], rel);
  });
});

test("글꼴이 실제로 그려진다", () => withPage("index.html", async page => {
  const r = await page.evaluate(async () => {
    await Promise.all(['700 16px "Noto Sans KR"', '600 16px "Fraunces"', '400 16px "Space Mono"'].map(f => document.fonts.load(f, f.includes("Noto") ? "가" : "A")));
    return [document.fonts.check('700 16px "Noto Sans KR"', "가"), document.fonts.check('600 16px "Fraunces"', "A"), document.fonts.check('400 16px "Space Mono"', "A"),
      [...document.fonts].some(f => f.family.replace(/"/g, "") === "Noto Sans KR" && f.status === "loaded")];
  });
  assert.deepStrictEqual(r, [true, true, true, true]);
}));

test("앱 복사본에 글꼴이 들어간다", () => {
  execFileSync("node", [path.join(ROOT, "app/scripts/build-web.mjs")]);
  const dir = path.join(ROOT, "app/www/fonts");
  const css = fs.readFileSync(path.join(dir, "fonts.css"), "utf8");
  const files = [...css.matchAll(/url\(\.\/([^)]+)\)/g)].map(m => m[1]);
  assert.ok(files.length > 100, String(files.length));
  for (const f of files) assert.ok(fs.existsSync(path.join(dir, f)), f);
});

test("글꼴 크기 한도: 12MB 미만", () => {
  const dir = path.join(ROOT, "fonts");
  const total = fs.readdirSync(dir).reduce((s, f) => s + fs.statSync(path.join(dir, f)).size, 0);
  assert.ok(total < 12 * 1024 * 1024, String(total));
});
