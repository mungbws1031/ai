/* 유튜브 앱 '공유 → 전자혀': 안드로이드 쪽 ShareIn 플러그인이 넘긴 글을 화면이 어떻게 다루는지 */
const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { RECIPE, withApp, mine, SAVED, store, cookTo } = require("./myhelpers");

/* 앱 흉내: addListener 로 받은 함수를 window.__share(글)로 부른다.
   화면이 뜨기 전에 온 공유(__early)는 진짜 플러그인처럼 듣기 시작할 때 바로 넘긴다 */
const nativeInit = () => {
  window.Capacitor = { isNativePlatform: () => true, Plugins: { ShareIn: {
    addListener(name, cb) {
      if (name !== "sharedText") return;
      window.__share = text => cb({ text });
      const early = sessionStorage.getItem("__early");
      if (early) { sessionStorage.removeItem("__early"); cb({ text: early }); }
    },
  } } };
};
const inApp = (fn, opts = {}) => withApp(fn, { init: nativeInit, ...opts });
const share = (page, text) => page.evaluate(t => window.__share(t), text);
const activeView = page => page.evaluate(() => document.querySelector(".view.active").id);
const URL_ = "https://youtube.com/shorts/abcdefghijk?feature=share";

test("유튜브 링크를 공유하면 찾기 화면 링크 칸에 넣고 바로 레시피로 바꾼다", async () => {
  let release; const gate = new Promise(r => (release = r));
  await inApp(async page => {
    await share(page, URL_);
    await page.waitForSelector("#shortsMsg:has-text('영상 글을 읽고 있어요')");
    assert.strictEqual(await activeView(page), "view-find");
    assert.strictEqual(await page.inputValue("#shortsUrl"), URL_);
    release();
    await page.waitForSelector("#dishSheet.show .dishsheet");
    assert.deepStrictEqual(page.__reqs.map(r => r.body), [{ url: URL_ }]);
    assert.strictEqual((await mine(page)).length, 1);
  }, { reply: async () => { await gate; return { status: 200, body: RECIPE }; } });
});

test("앱이 꺼져 있을 때 온 공유도 켜지면서 처리한다", async () => {
  await inApp(async page => {
    await page.evaluate(u => sessionStorage.setItem("__early", u), URL_);
    await page.reload();
    await page.waitForSelector("#dishSheet.show .dishsheet");
    assert.deepStrictEqual(page.__reqs.map(r => r.body), [{ url: URL_ }]);
  });
});

test("공유 글에서 유튜브 링크만 골라낸다", async () => {
  await inApp(async page => {
    const cases = [
      ["초간단 계란장 https://youtu.be/abcdefghijk?si=x1", "https://youtu.be/abcdefghijk?si=x1"],
      ["이거 봐!\nhttps://www.youtube.com/watch?v=abcdefghijk&t=3s\n맛있대", "https://www.youtube.com/watch?v=abcdefghijk&t=3s"],
      ["(https://m.youtube.com/watch?v=abcdefghijk).", "https://m.youtube.com/watch?v=abcdefghijk"],
      ["https://youtu.be/abcdefghijk를 보세요", "https://youtu.be/abcdefghijk"],
      ["youtu.be/abcdefghijk", "https://youtu.be/abcdefghijk"],
      ["https://blog.naver.com/a https://youtu.be/abcdefghijk", "https://youtu.be/abcdefghijk"],
      ["https://notyoutube.com/watch?v=abcdefghijk", ""],
      ["https://evil.com/?u=https://youtu.be/abcdefghijk", ""],
      ["https://youtube.com.evil.com/shorts/abcdefghijk", ""],
      ["https://www.instagram.com/reel/abc/", ""],
      ["링크 없는 글", ""], ["", ""], [null, ""], ["https://", ""],
    ];
    for (const [text, want] of cases)
      assert.strictEqual(await page.evaluate(t => findYoutubeLink(t), text), want, String(text));
  });
});

test("유튜브가 아닌 링크는 서버에 보내지 않고 기존 안내를 보여 준다", async () => {
  await inApp(async page => {
    await share(page, "https://www.instagram.com/reel/abc/");
    await page.waitForSelector("#shortsMsg:has-text('아직 유튜브만 돼요. 레시피 글이 있으면 붙여넣어도 돼요')");
    assert.strictEqual(await activeView(page), "view-find");
    assert.strictEqual(await page.locator("#shortsMsg .shorts-paste").count(), 1);
    assert.strictEqual(page.__reqs.length, 0);
  });
});

test("서버 주소가 없으면 보던 화면 그대로 두고 준비 중이라고만 알린다", async () => {
  await inApp(async page => {
    const before = await activeView(page);
    for (const t of [URL_, "https://www.instagram.com/reel/abc/"]) {
      await share(page, t);
      assert.match(await page.innerText("#toastMsg"), /아직 준비 중/);
      assert.strictEqual(await activeView(page), before);
    }
    await page.click('.nav button[data-view="find"]');
    assert.strictEqual(await page.locator("#shortsBox").isVisible(), false);
    assert.strictEqual(page.__reqs.length, 0);
  }, { override: false });
});

test("만드는 법을 보던 중이면 닫고 찾기로 가며, 뒤로가기도 멀쩡하다", async () => {
  await inApp(async page => {
    await page.evaluate(() => openHowTo("된장찌개"));
    await share(page, "https://www.instagram.com/reel/abc/");
    assert.strictEqual(await page.locator("#dishSheet.show").count(), 0);
    assert.strictEqual(await activeView(page), "view-find");
    assert.deepStrictEqual(await page.evaluate(() => history.state), { v: "find" });
    // 이어서 레시피를 열고 닫아도 찾기 화면에 머문다
    await share(page, URL_);
    await page.waitForSelector("#dishSheet.show .dishsheet");
    await page.goBack();
    assert.strictEqual(await page.locator("#dishSheet.show").count(), 0);
    assert.strictEqual(await activeView(page), "view-find");
  });
});

for (const [label, timer] of [["타이머가 도는", true], ["타이머 없는", false]])
  test(`${label} 요리 중에 '취소'하면 요리는 그대로, 링크만 넣어 둔다`, async () => {
    await inApp(async page => {
      await page.evaluate(() => { window.confirm = m => { window.__asked = m; return false; }; });
      await cookTo(page, "버터 계란빵", 1);
      if (timer) await page.click('#dishSheet .cook-card.now [data-ck="timer"]');
      await share(page, URL_);
      assert.ok(await page.evaluate(() => window.__asked));
      assert.ok(await page.locator("#dishSheet.show .cook-prog").count());
      assert.strictEqual(await page.inputValue("#shortsUrl"), URL_);
      assert.match(await page.innerText("#toastMsg"), /찾기 화면에 넣어 뒀어요/);
      assert.strictEqual(page.__reqs.length, 0);
    }, { storage: store(SAVED) });
  });

test("레시피를 고치던 중에 '취소'하면 고치던 글이 남는다", async () => {
  await inApp(async page => {
    await page.evaluate(() => { window.confirm = () => false; openMyEdit("m1"); });
    await page.fill("#dishSheet .me-name", "고치던 이름");
    await share(page, URL_);
    assert.strictEqual(await page.inputValue("#dishSheet .me-name"), "고치던 이름");
    assert.strictEqual(page.__reqs.length, 0);
  }, { storage: store(SAVED) });
});

test("이미 바꾸는 중이면 두 번째 공유는 보내지 않고 알려 준다", async () => {
  let release; const gate = new Promise(r => (release = r));
  await inApp(async page => {
    await share(page, URL_);
    await page.waitForSelector("#shortsMsg:has-text('영상 글을 읽고 있어요')");
    await share(page, "https://youtu.be/zzzzzzzzzzz");
    assert.match(await page.innerText("#toastMsg"), /끝나면 다시 공유해 주세요/);
    assert.strictEqual(await page.inputValue("#shortsUrl"), URL_);
    release();
    await page.waitForSelector("#dishSheet.show .dishsheet");
    assert.strictEqual(page.__reqs.length, 1);
  }, { reply: async () => { await gate; return { status: 200, body: RECIPE }; } });
});

test("안드로이드: 글 공유만 받고, 플러그인을 화면보다 먼저 등록한다", () => {
  const main = path.join(__dirname, "..", "app/android/app/src/main");
  const m = fs.readFileSync(path.join(main, "AndroidManifest.xml"), "utf8");
  const f = m.split("<intent-filter>").find(x => x.includes("android.intent.action.SEND\""));
  assert.ok(f, "SEND intent-filter 없음");
  assert.match(f, /android\.intent\.category\.DEFAULT/);
  assert.match(f, /android:mimeType="text\/plain"/);
  const j = fs.readFileSync(path.join(main, "java/com/jeonjahyeo/app/MainActivity.java"), "utf8");
  assert.match(j, /registerPlugin\(ShareInPlugin\.class\)[\s\S]*super\.onCreate/);
  const p = fs.readFileSync(path.join(main, "java/com/jeonjahyeo/app/ShareInPlugin.java"), "utf8");
  assert.match(p, /@CapacitorPlugin\(name = "ShareIn"\)/);
  assert.match(p, /notifyListeners\("sharedText", \w+, true\)/); // 화면이 뜨기 전에 온 공유를 잃지 않게
});
