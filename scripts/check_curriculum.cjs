/* Uses the Curriculum pages as a visitor would, at 1,400 and 375 px: node scripts/check_curriculum.cjs [address]. Serve the site first.
   Needs playwright and @axe-core/playwright (LENS_MODULES may name their folder). */
const req = m => { try { return require(m); } catch { return require(require('path').join(process.env.LENS_MODULES || '', m)); } };
const { chromium } = req('playwright'), Axe = (m => m.default || m)(req('@axe-core/playwright')), B = process.argv[2] || 'http://127.0.0.1:8767';
const VIEWS = ['overview', 'side', 'progression', 'strands', 'play', 'all', 'method'];
(async () => {
  const b = await chromium.launch(); let ok = 0; const bad = [], t = (c, m) => c ? ok++ : bad.push(m);
  const page = async w => { const c = await b.newContext({ viewport: { width: w, height: 900 }, reducedMotion: 'reduce' }), p = await c.newPage(); p.er = []; p.on('pageerror', e => p.er.push(e.message)); p.on('console', m => m.type() === 'error' && p.er.push(m.text())); return p; };
  const go = async (p, u) => { await p.goto(B + u); await p.waitForFunction(() => document.documentElement.classList.contains('cc-ready')); await p.waitForTimeout(400); };
  const look = async (p, at) => {
    const r = await p.evaluate(() => ({ o: document.documentElement.scrollWidth - innerWidth, x: /undefined|NaN|\[object/.exec(document.querySelector('main').innerText), bar: document.querySelectorAll('#cl-bar a[aria-current]').length, h: document.querySelector('h1').textContent,
      two: [...document.querySelectorAll('main section')].filter(s => [...s.querySelectorAll('.btn.use, .md-use')].filter(e => e.getClientRects().length).length > 1 && !s.querySelectorAll('.md-bar').length).length, thin: [...document.querySelectorAll('.cc-chart svg')].filter(s => s.getClientRects().length && s.getBoundingClientRect().width < 200).length }));
    t(r.o <= 0, at + ' sideways ' + r.o); t(!r.x, at + ' text ' + r.x); t(r.bar === 1, at + ' bar marks ' + r.bar); t(r.h.length > 3, at + ' heading'); t(!r.two, at + ' two Use this on one card'); t(!r.thin, at + ' a chart drawn too narrow');
    const a = (await new Axe({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations; t(!a.length, at + ' axe ' + a.map(v => v.id + ' ' + v.nodes[0].target).join('; ')); };
  const J = [];
  for (const w of [1400, 375]) {
    for (const v of VIEWS) J.push(async () => { const p = await page(w), at = `${w} ${v}`; await go(p, `/curriculum/?s=english&ks=KS2&tab=${v}`); await look(p, at);
      t(await p.evaluate(k => [...document.querySelectorAll('#cc-main>section[data-tab]')].every(s => (s.dataset.tab === k) || !s.getClientRects().length) && !!document.querySelector(`#cc-main>section[data-tab=${k}]`).getClientRects().length, v), at + ' shows its own cards only'); t(!p.er.length, at + ' ' + p.er[0]); await p.context().close(); });
    for (const u of ['gcse', 'threads', 'languages', 'respond']) J.push(async () => { const p = await page(w), at = `${w} ${u}`; await go(p, `/curriculum/${u}/`); await look(p, at); t(!p.er.length, at + ' ' + p.er[0]); await p.context().close(); });
    J.push(async () => { const p = await page(w), v = () => p.getAttribute('#cc-main', 'data-view');
      await go(p, '/curriculum/?s=history&ks=KS3'); await p.click('#cl-bar a[data-k=strands]'); t(await v() === 'strands' && /tab=strands/.test(p.url()), w + ' choose a view');
      await p.selectOption('#cc-subj', 'geography'); await p.waitForTimeout(700); t(await v() === 'strands' && /tab=strands/.test(p.url()) && /^Geography/.test(await p.textContent('h1')), w + ' a new subject keeps the view');
      await p.click('#cc-ks [data-k=KS2]'); await p.waitForTimeout(300); t(/key stage 2/.test(await p.textContent('h1')), w + ' key stage');
      await p.click('#cl-bar a[data-k=side]'); await p.goBack(); await p.waitForTimeout(500); t(await v() === 'strands', w + ' Back');
      await p.click('#cl-bar a[href="/curriculum/threads/"]'); await p.waitForFunction(() => document.documentElement.classList.contains('cc-ready')); t(/s=geography/.test(await p.getAttribute('#cl-bar a[data-v=side]', 'href')), w + ' the bar leads back to the same subject');
      await go(p, '/curriculum/?s=history&ks=KS3#sec-method'); t(await v() === 'method', w + ' an old section link');
      await go(p, '/curriculum/?s=history&ks=KS3'); const c = p.locator('canvas:visible').first(); await c.waitFor({ timeout: 8000 }); await c.scrollIntoViewIfNeeded(); await p.waitForTimeout(1500); const q = await c.boundingBox(); let say = '';
      for (let y = .1; y < .95 && !say; y += .04) for (let x = .08; x < .95 && !say; x += .025) { await p.mouse.move(q.x + x * q.width, q.y + y * q.height); say = await p.evaluate(() => { const e = document.querySelector('.lk-hov'); return e && !e.hidden ? e.textContent : ''; }); }
      t(say.length > 25, w + ' a dot names its statement'); t(!p.er.length, w + ' walk ' + p.er[0]); await p.context().close(); });
  }
  await Promise.all([...Array(6)].map(async () => { while (J.length) await J.shift()(); })); await b.close();
  console.log(ok + ' ok, ' + bad.length + ' failed'); console.log(bad.join('\n')); process.exit(bad.length ? 1 : 0);
})();
