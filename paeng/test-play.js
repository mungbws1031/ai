// node paeng/test-play.js — 실제 브라우저(Playwright)로 폰·PC 폭에서 엔딩까지 한 판씩 자동 플레이. 콘솔 오류·가로 넘침·예고 일치·재시작 경로·운동 줄 확인
const { chromium } = require('playwright');
const OUT = require('os').tmpdir();
const URL = 'file://' + require('path').join(__dirname, 'index.html');

async function run(width, height, tag, choicePolicy) {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p.goto(URL); await p.waitForTimeout(500);
  const btn = sel => p.locator(sel).first();
  const has = async sel => (await p.locator(sel).count()) > 0;
  const overflow = async () => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  const stats = { weeks: 0, events: 0, reviews: 0, recruitWeeks: 0, intelWeeks: 0, gymWeeks: 0, gymRow: true, fitShown: true, previews: 0, previewMatch: 0, maxOverflow: 0, hpWarn: 0, screens: {} };
  const shot = async name => { if (!stats.screens[name]) { stats.screens[name] = 1; await p.screenshot({ path: `${OUT}/${tag}-${name}.png` }); } };

  await p.fill('#nm', '테스트');
  await p.check('input[name=trait][value="appeal"]').catch(() => p.locator('input[name=trait]').first().check());
  await shot('start');
  await btn('[data-act=new]').click();

  let preview = null, guard = 0, ending = null;
  while (guard++ < 400) {
    await p.waitForTimeout(40);
    stats.maxOverflow = Math.max(stats.maxOverflow, await overflow());
    if (await has('[data-act=confirm]')) {
      await shot('plan');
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
    if (await has('[data-act=choose]')) {
      await shot('event');
      const txt = (await p.locator('main, body').first().innerText()).replace(/\s+/g, ' ');
      if (preview) { stats.previews++; if (txt.includes(preview.slice(0, 12))) stats.previewMatch++; preview = null; }
      const n = await p.locator('[data-act=choose]').count();
      await p.locator('[data-act=choose]').nth(choicePolicy(stats.events++, n)).click();
      continue;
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
  const bad = res.filter(r => r.errors.length || r.maxOverflow > 0 || !r.ending || r.previews !== r.previewMatch || !r.endedEntry || !r.gymRow || !r.fitShown || !r.gymWeeks);
  console.log(bad.length ? 'FAIL ' + bad.map(r => r.tag).join(',') : 'PASS  폰·PC 한 판씩 엔딩까지, 오류 0');
  if (bad.length) process.exit(1);
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
