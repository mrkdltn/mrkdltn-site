/* Uses the unified view (/one/) as a visitor would, at 1,300 and 375 px: node scripts/check_lens.cjs [address]. Needs playwright and @axe-core/playwright. */
const req = m => { try { return require(m); } catch { return require(require('path').join(process.env.LENS_MODULES || '', m)); } };
const { chromium } = req('playwright'), Axe = (m => m.default || m)(req('@axe-core/playwright')), B = process.argv[2] || 'http://127.0.0.1:8767';
const LN = ['all', 'achievement', 'curriculum', 'attendance', 'inclusion', 'personal', 'leadership', 'early', 'post16', 'staffing', 'places', 'money'];
const PL = ['E92000001', 'E12000005', 'E08000026', 'E06000053', 'E09000001', '137181', '100000', '117823', '148585'];
(async () => {
  const b = await chromium.launch(); let ok = 0; const bad = [], t = (c, m) => c ? ok++ : bad.push(m);
  const run = async (w, pl, ph) => {
    const c = await b.newContext({ viewport: { width: w, height: 850 }, reducedMotion: 'reduce', isMobile: w < 500, hasTouch: w < 500 }), p = await c.newPage(); let er = [];
    p.on('pageerror', e => er.push(e.message)); p.on('console', m => m.type() === 'error' && er.push(m.text()));
    for (const l of LN) {
      er = []; await p.goto(`${B}/one/?p=${pl}&l=${l}&ph=${ph}`); const at = [w, pl, ph, l].join(' '); if (!await p.waitForSelector('#on-body[data-at]', { timeout: 6000 }).catch(() => 0)) { bad.push(at + ' nothing drawn ' + er[0]); continue; }
      for (const s of await p.$$('#on-body details > summary')) await s.click(); await p.waitForFunction(() => [...document.querySelectorAll('.on-t')].every(d => d.textContent.trim()), null, { timeout: 5000 }).catch(() => 0);
      const r = await p.evaluate(() => { const T = document.querySelector('main').innerText; return { o: document.documentElement.scrollWidth - innerWidth, h: document.querySelector('#on-body h2').textContent, x: /undefined|NaN|\[object|null|Infinity/.exec(T), e: [...document.querySelectorAll('.on-t')].filter(d => !d.textContent.trim()).length, small: [...document.querySelectorAll('main svg text')].filter(e => e.getBoundingClientRect().height < 11).length }; });
      t(!er.length, at + ' error ' + er[0]); t(r.o <= 0, at + ' sideways ' + r.o); t(r.h && !r.x, at + ' text ' + r.x); t(!r.e, at + ' empty trend'); t(!r.small, at + ' small labels ' + r.small);
      if (['137181', 'E08000026', 'E92000001'].includes(pl) && ph === 'S') { const a = (await new Axe({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations; t(!a.length, at + ' axe ' + a.map(v => v.id + ' ' + v.nodes[0].target).join('; ')); }
    }
    await c.close();
  };
  const walk = async w => {
    const c = await b.newContext({ viewport: { width: w, height: 850 } }), p = await c.newPage(), at = () => p.getAttribute('#on-body', 'data-at'), to = (x, m) => p.waitForFunction(v => document.querySelector('#on-body').dataset.at === v, x, { timeout: 5000 }).then(() => t(1), async () => t(0, `${w} ${m}: at ${await at()}`));
    await p.goto(B + '/one/'); await to('E92000001allS', 'opens on England');
    await p.click('#on-lens a:has-text("Staffing")'); await to('E92000001staffingS', 'choose a lens');
    await p.fill('#on-q', 'coventry'); await p.waitForSelector('#on-r a'); await p.keyboard.press('Enter'); await to('E08000026staffingS', 'search keeps the lens');
    await p.click('[data-ph="P"]'); await to('E08000026staffingP', 'primary schools');
    await p.click('#on-body tbody a >> nth=0'); const s = await p.waitForFunction(() => /^\d{6}staffingP$/.test(document.querySelector('#on-body').dataset.at)).then(() => 1, () => 0); t(s, w + ' a school in the list keeps the lens');
    await p.click('#on-lens a:has-text("Money")'); await p.waitForTimeout(400); t(/moneyP$/.test(await at()), w + ' money'); await p.click('#on-crumb a:has-text("West Midlands")'); await to('E12000005moneyP', 'up a level keeps the lens');
    await p.goBack(); await p.waitForTimeout(500); t(/^\d{6}moneyP$/.test(await at()), w + ' Back'); await p.goto(B + '/one/?p=999999'); await p.waitForTimeout(500); t(/not here/.test(await p.textContent('#on-name')), w + ' unknown place');
    await p.goto(B + '/one/?p=E08000026&ph=P'); await p.waitForSelector('.on-fil'); await p.fill('.on-fil', 'catholic'); t(await p.locator('#on-body tbody tr:visible').count() > 2, w + ' filter'); await c.close();
  };
  const J = (process.argv[3] ? [+process.argv[3]] : [1300, 375]).map(w => () => walk(w)); const WS = process.argv[3] ? [+process.argv[3]] : [1300, 375];
  for (const w of WS) for (const pl of PL) for (const ph of /^E/.test(pl) ? 'SP' : 'S') J.push(() => run(w, pl, ph));
  await Promise.all([...Array(6)].map(async () => { while (J.length) await J.shift()(); })); await b.close();
  console.log(ok + ' ok, ' + bad.length + ' failed'); console.log([...new Set(bad)].slice(0, 25).join('\n')); process.exit(bad.length ? 1 : 0);
})();
