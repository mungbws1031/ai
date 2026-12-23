const path = require("path");
const { pathToFileURL } = require("url");

/* 첫 화면은 3D 골목이다. 골목을 보는 테스트가 아니면 '오늘' 화면에서 시작해 3D 를 띄우지 않는다
   (앱이 새로고침 때 쓰는 화면 복원을 그대로 쓴다). 골목 테스트는 rawPlaywright 를 쓴다. */
const START_TODAY = () => { try { if (window.top === window && !history.state && /index\.html$/.test(location.pathname)) history.replaceState({ v: "sense" }, ""); } catch (e) {} };
function loadPlaywright() {
  const pw = rawPlaywright();
  const chromium = Object.create(pw.chromium, {
    launch: { value: async (opts) => {
      const browser = await pw.chromium.launch(opts), make = browser.newContext.bind(browser);
      browser.newContext = async (o) => { const ctx = await make(o); await ctx.addInitScript(START_TODAY); return ctx; };
      return browser;
    } },
  });
  return { chromium, devices: pw.devices };
}

function rawPlaywright() {
  try {
    return require("playwright");
  } catch (e) {
    const root = require("child_process").execSync("npm root -g").toString().trim();
    return require(path.join(root, "playwright"));
  }
}

const APP_URL = pathToFileURL(path.join(__dirname, "..", "index.html")).href;

function pageUrl(relPath) {
  return pathToFileURL(path.join(__dirname, "..", relPath)).href;
}

async function openApp({ storage, device } = {}) {
  const pw = loadPlaywright();
  const { chromium } = pw;
  const browser = await chromium.launch();
  const context = await browser.newContext(device ? pw.devices[device] : {});
  if (storage) {
    await context.addInitScript((data) => {
      try {
        for (const [k, v] of Object.entries(data)) localStorage.setItem(k, v);
      } catch (e) {}
    }, storage);
  }
  const page = await context.newPage();
  page.__errors = [];
  page.on("pageerror", (err) => page.__errors.push(String(err)));
  await page.goto(APP_URL);
  return { browser, page };
}

async function engineSnapshot(page) {
  return page.evaluate(() => {
    const out = {};
    const round = (n) => Math.round(n * 100) / 100;
    for (const style of STYLES) {
      for (const categoryId of ["stir_fry", "stew", "noodle_pasta"]) {
        const r = calcRecipe({ categoryId, stylePresetId: style.id, foodWeightG: 300, intensity: "normal" });
        out[style.id + "|" + categoryId] = {
          ingredients: r.ingredients.map((i) => ({ id: i.id, amountG: round(i.amountG) })),
          zon: { score: r.zon.score, fit: r.zon.fit },
        };
      }
    }
    return out;
  });
}

/* 검색창·맛 카드는 찾기 화면에 있다. 이미 찾기 화면이면 아무것도 하지 않는다 */
async function toFind(page) {
  if (!(await page.locator("#view-find.active").count())) await page.click('.nav button[data-view="find"]');
}

/* 스크롤 요리 모드: 화면 가운데의 단계가 '지금 단계' */
const NOW = "#dishSheet .cook-card.now";
async function toStep(page, n) {
  await page.locator(`#dishSheet .cook-card[data-step="${n}"]`).evaluate(el => el.scrollIntoView({ block: "center" }));
  await page.waitForSelector(`#dishSheet .cook-card.now[data-step="${n}"]`);
}

module.exports = { rawPlaywright, NOW, toStep, openApp, engineSnapshot, APP_URL, pageUrl, loadPlaywright, toFind };
