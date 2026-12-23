// node banlife/test-play.js — 실제 브라우저(Playwright)로 폰·PC 폭에서 1년(또는 위기→다시 하기)을 끝까지 자동 플레이.
// 확인: 콘솔·페이지 오류 0, 가로 넘침 0, 외부 네트워크 요청 0, 미리 보기 일치, 위기 → 다시 하기, 엔딩 화면
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.env.SHOT_DIR || require('os').tmpdir();
const URL = 'file://' + path.join(__dirname, 'index.html');

async function run(width, height, tag, mode) {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width, height }, deviceScaleFactor: 1 })).newPage();
  const errors = [], external = [];
  p.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  p.on('request', r => { if (!r.url().startsWith('file://') && !r.url().startsWith('data:')) external.push(r.url()); });
  await p.goto(URL);
  const has = async sel => (await p.locator(sel).count()) > 0;
  const overflow = () => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  const st = { weeks: 0, maxOverflow: 0, crises: 0, retries: 0, previews: 0, previewMatch: 0, shots: {} };
  const shot = async name => { if (!st.shots[name]) { st.shots[name] = 1; await p.screenshot({ path: `${OUT}/banlife-${tag}-${name}.png`, fullPage: true }); } };

  // 별명 없이 시작하면 안내가 뜬다
  await p.click('[data-act=new]');
  const why = await p.locator('#why').innerText();
  if (!/별명/.test(why)) errors.push('no nickname warning');
  await p.fill('#nm', '반짝이');
  await p.click('[data-act=av][data-k=style][data-v="2"]');
  await p.click('[data-act=av][data-k=shirt] >> nth=2');
  await shot('start');
  await p.click('[data-act=new]');

  let preview = null, guard = 0;
  while (guard++ < 200) {
    st.maxOverflow = Math.max(st.maxOverflow, await overflow());
    if (await has('[data-act=confirm]')) {
      await shot('plan');
      const save = await p.evaluate(() => JSON.parse(localStorage.getItem('banlife.save.v1')).game);
      // 계획 비우기
      for (const k of ['study', 'raise', 'teacher', 'play', 'care', 'look', 'rest'])
        while (await p.locator(`[data-act=dec][data-k=${k}]:not([disabled])`).count()) await p.click(`[data-act=dec][data-k=${k}]`);
      const w = save.week;
      const plan = mode === 'study' ? { study: 5 }
        : mode === 'easygoing' ? { study: 2, play: 1, rest: 2 }
        : save.energy < 25 ? { study: 2, play: 1, rest: 2 }
        : w % 4 === 2 ? { study: 2, play: 1, look: 1, rest: 1 } : { study: 2, raise: 1, play: 1, care: 1 };
      for (const [k, n] of Object.entries(plan)) for (let i = 0; i < n; i++) await p.click(`[data-act=inc][data-k=${k}]`);
      if (plan.care) {
        if (!(await p.locator('[data-act=confirm]').isDisabled())) errors.push('confirm enabled without care target');
        const g = ['seoa', 'doyun', 'eunho', 'siwoo', 'yerin', 'chaewon'];
        const target = g.filter(id => !save.kids[id].buddy).sort((a, c) => save.kids[a].like - save.kids[c].like)[0] || 'haeun';
        await p.click(`[data-act=pick][data-id=${target}]`);
        await shot('plan-care');
      }
      preview = save.looked && save.nextCard ? save.nextCard : null;
      if (await has('.peek')) { st.previews++; await shot('plan-peek'); }
      await p.click('[data-act=confirm]');
      continue;
    }
    if (await has('[data-act=choose]')) {
      await shot('event');
      const g = await p.evaluate(() => JSON.parse(localStorage.getItem('banlife.save.v1')).game);
      if (preview) {
        const txt = await p.locator('.event .text').innerText();
        const ev = await p.evaluate(id => window.BanSim.EV_BY[id].text.slice(0, 8), preview);
        if (txt.startsWith(ev.replace(/\{.*$/, '').slice(0, 6))) st.previewMatch++; else errors.push('preview mismatch ' + preview);
      }
      const n = await p.locator('[data-act=choose]').count();
      await p.click(`[data-act=choose] >> nth=${mode !== 'balanced' ? 0 : Math.min(1, n - 1)}`);
      st.weeks++;
      continue;
    }
    if (await has('[data-act=next]')) {
      if (await has('.show')) await shot('result-show');
      if (await has('.hero')) await shot('result-hero');
      await shot('result');
      await p.click('[data-act=next]');
      continue;
    }
    if (await has('[data-act=retry]')) {
      st.crises++; await shot('crisis');
      if (st.retries >= 1) break;
      st.retries++;
      await p.click('[data-act=retry]');
      continue;
    }
    if (await has('[data-act=home]')) {
      await shot('end');
      st.ending = await p.evaluate(() => JSON.parse(localStorage.getItem('banlife.save.v1') || '{}').game?.ending || null);
      st.stamp = await p.locator('.stamp').innerText();
      break;
    }
    errors.push('stuck: ' + (await p.locator('body').innerText()).slice(0, 80));
    break;
  }
  // 친구들 겹창·도움말 열고 닫기
  if (await has('[data-act=home]')) await p.click('[data-act=home]');
  await p.click('[data-act=new]');
  await p.click('[data-act=sheet-kids]'); await shot('roster');
  st.maxOverflow = Math.max(st.maxOverflow, await overflow());
  await p.keyboard.press('Escape');
  await p.click('[data-act=sheet-help]'); await shot('help');
  await p.click('[data-act=sheet-close]');
  const meta = await p.evaluate(() => localStorage.getItem('banlife.meta.v1'));
  await b.close();
  return { tag, mode, ...st, shots: Object.keys(st.shots).length, errors, external, meta };
}

(async () => {
  const runs = [await run(390, 844, 'phone', 'balanced'), await run(1280, 800, 'pc', 'balanced'),
    await run(390, 844, 'phone-easy', 'easygoing'), await run(1280, 800, 'pc-easy', 'easygoing'),
    await run(390, 844, 'phone-study', 'study')];
  let bad = 0;
  for (const r of runs) {
    console.log(JSON.stringify({ ...r, errors: r.errors.slice(0, 5) }));
    if (r.errors.length || r.external.length || r.maxOverflow > 0) bad++;
    if (r.mode === 'balanced' && (r.weeks < 20 || r.crises)) { console.log('  expected a full year without crisis'); bad++; }
    if (r.mode === 'easygoing' && r.stamp !== '나답게') { console.log("  expected the '나답게' ending"); bad++; }
    if (r.mode === 'study' && !r.crises) { console.log('  expected a crisis for study-only'); bad++; }
    if (r.mode === 'balanced' && r.previews !== r.previewMatch) bad++;
  }
  console.log(bad ? 'FAIL' : 'ok — screenshots in ' + OUT);
  process.exit(bad ? 1 : 0);
})();
