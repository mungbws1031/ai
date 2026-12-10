// node paeng/test-play.js — 실제 브라우저(Playwright)로 폰·PC 폭에서 엔딩까지 한 판씩 자동 플레이. 콘솔 오류·가로 넘침·예고 일치·재시작 경로·운동 줄 확인 · 아바타(시작·계획·사건 화면의 내 사원증 사진)
// · 대화 장면: 대사를 클릭·Enter·Space·다음 버튼·건너뛰기로 넘기고, 선택지 고른 뒤 그 사람의 반응 줄과 ♥ 표시 확인
const { chromium } = require('playwright');
const OUT = require('os').tmpdir();
const URL = 'file://' + require('path').join(__dirname, 'index.html');

async function run(width, height, tag, choicePolicy) {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  // 웹폰트(CDN)는 네트워크가 막힌 곳에서도 게임 오류로 세지 않는다: 받아지면 그대로, 아니면 빈 응답
  await ctx.route(/^https:\/\/(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)\//, async r => {
    try { await r.fulfill({ response: await r.fetch() }); }
    catch (e) { await r.fulfill({ status: 200, contentType: r.request().resourceType() === 'stylesheet' ? 'text/css' : 'font/woff2', body: '' }); }
  });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p.goto(URL); await p.waitForTimeout(500);
  const btn = sel => p.locator(sel).first();
  const has = async sel => (await p.locator(sel).count()) > 0;
  const overflow = async () => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  const stats = { avatar: {}, planMe: true, eventMe: true, weeks: 0, events: 0, reviews: 0, recruitWeeks: 0, intelWeeks: 0, gymWeeks: 0, gymRow: true, fitShown: true, previews: 0, previewMatch: 0, maxOverflow: 0, hpWarn: 0, screens: {},
    dialogs: 0, nameTags: 0, replies: 0, floats: 0, floatLive: 0, keyAdv: 0, clickAdv: 0, skips: 0, keyChoose: 0, sceneTargets: true, liveLines: 0 };
  const shot = async name => { if (!stats.screens[name]) { stats.screens[name] = 1; await p.screenshot({ path: `${OUT}/${tag}-${name}.png` }); } };

  await p.fill('#nm', '테스트');
  await p.check('input[name=trait][value="appeal"]').catch(() => p.locator('input[name=trait]').first().check());
  // 주인공 고르기: 기본은 m1, 라벨 클릭 → f1, 키보드(ArrowLeft/Right)로 m1 ↔ f1, 마지막은 f1로 입사
  const meAttr = async (sel) => p.evaluate(s => { const e = document.querySelector(s); return e ? e.getAttribute('data-hero') : null; }, sel);
  stats.avatar.dflt = (await meAttr('#me-preview img[data-me]')) === 'm1';
  await btn('label.hero-card:has(input[value=f1])').click(); await p.waitForTimeout(40);
  stats.avatar.random = (await meAttr('#me-preview img[data-me]')) === 'f1';
  await p.focus('input[name=av-hero][value=f1]'); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(40);
  stats.avatar.keyboard = await p.evaluate(() => document.querySelector('input[name=av-hero]:checked').value === 'm1');
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(40);
  stats.avatar.start = (await meAttr('#me-preview img[data-me]')) === 'f1';
  stats.avatar.optTargets = await p.evaluate(() => [...document.querySelectorAll('label.hero-card')].every(l => { const r = l.getBoundingClientRect(); return r.height >= 44 && r.width >= 44; }));
  stats.avatar.radio = await p.evaluate(() => document.querySelectorAll('input[name=av-hero][type=radio]').length === 2 && !!document.querySelector('fieldset.heroes legend'));
  await shot('start');
  await btn('[data-act=new]').click();
  await p.waitForTimeout(60);
  stats.avatar.saved = await p.evaluate(() => { try { const a = JSON.parse(localStorage.getItem('paeng.save.v2')).avatar; return a.hero === 'f1' && Object.keys(a).length === 1; } catch (e) { return false; } });

  let preview = null, guard = 0, ending = null, inScene = false, sceneTag = false, adv = 0;
  const targetsOk = async sels => p.evaluate(ss => ss.every(s => [...document.querySelectorAll(s)].every(e => { const r = e.getBoundingClientRect(); return r.height >= 44 && r.width >= 44; })), sels);
  // 대사 넘기기: 상자 클릭 · Enter · Space · 다음 버튼을 돌아가며 (글자가 나오는 중이면 첫 입력은 한 줄을 다 보여 준다)
  const advanceDialog = async () => {
    const m = adv++ % 4;
    if (m === 0) { stats.clickAdv++; await p.click('.dlg .say'); }
    else if (m === 1) { stats.keyAdv++; await p.keyboard.press('Enter'); }
    else if (m === 2) { stats.keyAdv++; await p.keyboard.press(' '); }
    else await btn('[data-act=adv]').click();
  };
  while (guard++ < 2500) {
    await p.waitForTimeout(40);
    stats.maxOverflow = Math.max(stats.maxOverflow, await overflow());
    if (await has('[data-act=confirm]')) {
      await shot('plan');
      if ((await meAttr('.top img[data-me]')) !== 'f1') stats.planMe = false;
      const body = await p.locator('body').innerText();
      if (/체력이 바닥/.test(body)) { stats.hpWarn++; await shot('plan-lowhp'); }
      const hp = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('paeng.save.v2')).hp; } catch (e) { return 100; } });
      const w = stats.weeks;
      if (!(await has('[data-act=inc][data-k=gym]'))) stats.gymRow = false;
      if (!/단련 \d+\/10/.test(body)) stats.fitShown = false;
      // 체력 40 미만이거나 5주에 한 번은 등용 대신 운동
      const alloc = hp < 30 ? { work: 2, pitch: 1, boss: 1, rest: 1 }
        : (hp < 40 || w % 5 === 4) ? { work: 2, pitch: 1, boss: 1, gym: 1 }
        : (w % 3 === 2 ? { work: 2, pitch: 1, boss: 1, intel: 1 } : { work: 2, pitch: 1, boss: 1, recruit: 1 });
      { let g=0; while (g++ < 12 && (await p.locator('[data-act=dec]:not([disabled])').count()) > 0) await p.locator('[data-act=dec]:not([disabled])').first().click(); }
      for (const [k, n] of Object.entries(alloc)) for (let i = 0; i < n; i++) await btn(`[data-act=inc][data-k=${k}]`).click();
      if (alloc.recruit) {
        stats.recruitWeeks++;
        await p.waitForTimeout(60); if (!(await has('[data-act=choose-target]'))) { await btn('[data-act=pick]').click(); await p.waitForTimeout(40); }
        await shot('roster-pick');
        const targets = p.locator('[data-act=choose-target]:not([disabled])');
        const n = await targets.count();
        await targets.nth(stats.weeks % Math.max(1, Math.min(n, 4))).click();
      }
      if (alloc.intel) stats.intelWeeks++;
      if (alloc.gym) stats.gymWeeks++;
      const dis = await btn('[data-act=confirm]').isDisabled();
      if (dis) throw new Error('confirm disabled with full allocation at week ' + w);
      await btn('[data-act=confirm]').click(); stats.weeks++;
      continue;
    }
    // 사건 = 대화 장면: 대사(line) → 선택지(choice) → 반응(reply) → 결과
    if (await has('.dlg')) {
      const step = await p.getAttribute('.dlg', 'data-step');
      if (step === 'line') {
        if (!inScene) {
          inScene = true; sceneTag = false; stats.dialogs++;
          await shot('event');
          if ((await meAttr('.vs-me img[data-me]')) !== 'f1') stats.eventMe = false;
          const txt = (await p.locator('main, body').first().innerText()).replace(/\s+/g, ' ');
          if (preview) { stats.previews++; if (txt.includes(preview.slice(0, 12))) stats.previewMatch++; preview = null; }
          if (!(await targetsOk(['[data-act=adv]', '[data-act=skip]']))) stats.sceneTargets = false;
          // 대화 상자는 role=region, 새 줄은 aria-live 영역(#vn-live)에
          if ((await p.getAttribute('.dlg', 'role')) !== 'region' || !(await p.locator('#vn-live').innerText()).trim()) stats.sceneTargets = false;
          // 다섯 번에 한 번은 건너뛰기
          if (stats.dialogs % 5 === 0) { stats.skips++; await btn('[data-act=skip]').click(); continue; }
        }
        if (await has('.dlg .tag')) sceneTag = true;
        if (/\S/.test(await p.locator('#vn-live').innerText())) stats.liveLines++;
        await advanceDialog();
        continue;
      }
      if (step === 'choice') {
        inScene = false;
        if (sceneTag || await has('.dlg .tag')) stats.nameTags++;
        await shot('event-choice');
        if (!(await targetsOk(['[data-act=choose]']))) stats.sceneTargets = false;
        const n = await p.locator('[data-act=choose]').count();
        const ci = choicePolicy(stats.events++, n);
        if (stats.events % 4 === 3) { stats.keyChoose++; await p.keyboard.press(String(ci + 1)); }
        else await p.locator('[data-act=choose]').nth(ci).click();
        await p.waitForTimeout(60);
        // 고른 뒤: 그 사람의 반응 한 줄이 대화 상자에
        if (await has('.dlg[data-step=reply]')) {
          const say = (await p.locator('.dlg .say').innerText()).trim();
          if (say) stats.replies++;
          if (await has('.fl')) {
            stats.floats++; await shot('reply-like');
            if (/호감 [+−]\d/.test(await p.locator('#vn-live').innerText())) stats.floatLive++;
          }
        }
        continue;
      }
      if (step === 'reply') { await advanceDialog(); continue; }
    }
    if (await has('[data-act=next]')) {
      await shot('result');
      const body = await p.locator('body').innerText();
      if (await has('.notice.preview p')) { preview = (await p.locator('.notice.preview p').first().innerText()).trim(); await shot('result-preview'); }
      await btn('[data-act=next]').click(); continue;
    }
    if (await has('[data-act=after-review]')) { stats.reviews++; await shot('review'); await btn('[data-act=after-review]').click(); continue; }
    if (await has('[data-act=retro]')) { await shot('ending'); ending = (await p.locator('body').innerText()).split('\n').slice(0, 3).join(' / '); await btn('[data-act=retro]').click(); continue; }
    if (await has('[data-act=restart]')) { await shot('retro'); break; }
    throw new Error('stuck: no known button. text=' + (await p.locator('body').innerText()).slice(0, 200));
  }
  const canRetry = await has('[data-act=retry]');
  // 새로고침 경로: 엔딩 후 시작 화면에 '지난 판 결말 보기'
  await p.reload(); await p.waitForTimeout(400);
  const startText = await p.locator('body').innerText();
  const endedEntry = /지난 판 결말 보기/.test(startText);
  await b.close();
  return { tag, ending, canRetry, endedEntry, errors, ...stats, screens: Object.keys(stats.screens).join(',') };
}

(async () => {
  const res = [];
  res.push(await run(390, 844, 'phone', (i, n) => (n > 1 && i % 3 === 1 ? 1 : 0)));
  res.push(await run(1100, 800, 'pc', (i, n) => (n > 2 && i % 2 ? 2 : 0)));
  console.log(JSON.stringify(res, null, 1));
  const bad = res.filter(r => r.errors.length || r.maxOverflow > 0 || !r.ending || r.previews !== r.previewMatch || !r.endedEntry || !r.gymRow || !r.fitShown || !r.gymWeeks
    || !r.planMe || !r.eventMe || !r.avatar.dflt || !r.avatar.radio || !r.avatar.random || !r.avatar.keyboard || !r.avatar.start || !r.avatar.saved || !r.avatar.optTargets
    || r.dialogs !== r.events || r.replies !== r.events || !r.nameTags || !r.floats || r.floatLive !== r.floats || !r.keyAdv || !r.clickAdv || !r.skips || !r.keyChoose || !r.sceneTargets || !r.liveLines);
  console.log(bad.length ? 'FAIL ' + bad.map(r => r.tag).join(',') : 'PASS  폰·PC 한 판씩 엔딩까지, 오류 0, 아바타가 시작·계획·사건 화면에, 사건마다 대화 → 선택 → 반응');
  if (bad.length) process.exit(1);
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
