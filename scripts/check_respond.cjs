/* Uses /curriculum/respond/ as a visitor would: choose a part, choose statements, answer, reload, copy, clear. Serve the site first.
     node scripts/check_respond.cjs [address] [folder for pictures] */
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:8765', out = process.argv[3];
(async () => {
  const b = await chromium.launch(); let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n, v ? '' : x === undefined ? '' : x); };
  await Promise.all([375, 1400].map(async (w) => {
    const c = await b.newContext({ viewport: { width: w, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'], acceptDownloads: true }), p = await c.newPage(), errs = [], posts = [];
    p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => m.type() === 'error' && errs.push(m.text())); p.on('request', (r) => { if (r.method() !== 'GET' && !/cloudflareinsights|cdn-cgi/.test(r.url())) posts.push(r.url()); });
    const go = async (u) => { await p.goto(base + u); await p.waitForFunction(() => document.documentElement.classList.contains('cc-ready')); await p.waitForTimeout(300); };
    await go('/curriculum/respond/?p=history&ks=KS3');
    ok(`${w} history has nine questions, 132 to 140`, await p.locator('.rp-q').count() === 9 && await p.locator('.rp-q').first().getAttribute('data-n') === '132');
    const tiles = await p.locator('#rp-facts .v').allTextContents(); ok(`${w} history KS3 figures agree with the Subjects page (23 statements, 16 new, 3 with no close match)`, tiles[0] === '23' && tiles[1] === '16' && tiles[3] === '3', tiles);
    ok(`${w} no sideways scroll`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await p.locator('.rp-pick').nth(0).click(); await p.locator('.rp-pick').nth(1).click();
    await p.locator('#rp-form input[type=radio]').nth(1).check(); await p.fill('#r132', 'A first reason'); await p.fill('#t139', 'Nothing to remove');
    await p.click('[data-addr="140"]'); await p.click('[data-adds="140"]');
    const t = await p.inputValue('#t140'); ok(`${w} reasons and statements join the last answer`, /Question 132 \(Agree\): A first reason/.test(t) && (t.match(/“/g) || []).length === 2, t);
    await p.click('[data-copy="140"]'); ok(`${w} copy puts the answer on the clipboard`, (await p.evaluate(() => navigator.clipboard.readText())).replace(/\r/g, '') === t);
    if (out) await p.screenshot({ path: `${out}/history-${w}.png`, fullPage: true });
    // another tab, another subject: neither loses the other's notes
    const q = await c.newPage(); await q.goto(base + '/curriculum/respond/?p=music'); await q.waitForSelector('#rp-form [data-t]'); await q.locator('#rp-form [data-t]').first().fill('A music note'); await q.close();
    await p.locator('[name=q133]').first().check(); await p.fill('#r133', 'Second reason'); await go('/curriculum/respond/?p=history');
    ok(`${w} notes are there after a reload`, await p.inputValue('#t140') === t && await p.inputValue('#r133') === 'Second reason' && await p.locator('[name=q132]:checked').inputValue() === 'Agree');
    ok(`${w} both parts are listed as begun`, await p.locator('#rp-begun li').count() === 2);
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('#rp-txt')]); const txt = require('fs').readFileSync(await d.path(), 'utf8');
    ok(`${w} the download has both parts`, /HISTORY PROGRAMME/.test(txt) && /MUSIC PROGRAMME/.test(txt) && /Answer: Agree/.test(txt));
    await p.fill('#rp-search', 'zzzz'); ok(`${w} an empty search says so`, /^0 statements/.test(await p.textContent('#rp-count')));
    await p.click('[data-go="music"]'); await p.waitForTimeout(500); ok(`${w} a begun part opens from the list`, await p.inputValue('#rp-part') === 'music');
    for (const v of await p.locator('#rp-part option').evaluateAll((o) => o.map((x) => x.value))) {
      await p.selectOption('#rp-part', v); await p.waitForFunction((x) => location.search.includes('p=' + x) && document.querySelectorAll('.rp-q').length, v); await p.waitForTimeout(w > 400 ? 350 : 120);
      if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) ok(`${w} ${v} fits`, false);
      if (w > 400 && out) console.log('    ', v, '|', await p.textContent('#rp-changes-h'), '|', await p.textContent('#rp-q-h'));
    }
    p.on('dialog', (x) => x.accept()); await p.click('#rp-clear'); await p.waitForTimeout(400); ok(`${w} clear leaves nothing`, await p.evaluate(() => localStorage.getItem('cc-respond')) === null);
    await go('/curriculum/?s=design-and-technology&ks=KS3&p=food-and-nutrition'); ok(`${w} the Subjects page links to the same part`, /respond\/\?p=food-and-nutrition&ks=KS3/.test(await p.getAttribute('#cc-plan', 'href')), await p.getAttribute('#cc-plan', 'href'));
    ok(`${w} no errors`, !errs.length, errs.slice(0, 3)); ok(`${w} nothing was sent`, !posts.length, posts);
    await c.close();
  }));
  await b.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
