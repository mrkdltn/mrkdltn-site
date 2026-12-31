/* Uses the unified view (/one/) as a visitor would, at 1,300 and 375 px: node scripts/check_lens.cjs [address]. Needs playwright and @axe-core/playwright. */
const req = m => { try { return require(m); } catch { return require(require('path').join(process.env.LENS_MODULES || '', m)); } };
const { chromium } = req('playwright'), Axe = (m => m.default || m)(req('@axe-core/playwright')), B = process.argv[2] || 'http://127.0.0.1:8767';
const LN = ['all', 'achievement', 'curriculum', 'attendance', 'inclusion', 'early', 'post16', 'staffing', 'classes', 'places', 'money', 'neighbourhood', 'outside', 'changes', 'similar', 'about'];
const PL = ['E92000001', 'E12000005', 'E08000026', 'E06000053', 'E09000001', '137181', '100000', '117823', '148585'];
(async () => {
  const b = await chromium.launch(); let ok = 0; const bad = [], t = (c, m) => c ? ok++ : bad.push(m);
  const run = async (w, pl, ph) => {
    const c = await b.newContext({ viewport: { width: w, height: 850 }, reducedMotion: 'reduce', isMobile: w < 500, hasTouch: w < 500 }), p = await c.newPage(); let er = [];
    p.on('pageerror', e => er.push(e.message)); p.on('console', m => m.type() === 'error' && er.push(m.text()));
    for (const l of LN) {
      er = []; await p.goto(`${B}/one/?p=${pl}&l=${l}&ph=${ph}`); const at = [w, pl, ph, l].join(' '); if (!await p.waitForSelector('#on-body[data-at]', { timeout: 6000 }).catch(() => 0)) { bad.push(at + ' nothing drawn ' + er[0]); continue; }
      for (const s of await p.$$('#on-body details:not([open], .on-fold, .on-host *) > summary')) await s.click(); await p.waitForFunction(() => [...document.querySelectorAll('.on-t')].every(d => d.textContent.trim()), null, { timeout: 5000 }).catch(() => 0);
      const r = await p.evaluate(() => { const T = document.querySelector('main').innerText; return { o: document.documentElement.scrollWidth - innerWidth, h: document.querySelector('#on-body h2').textContent, x: /undefined|NaN|\[object|null|Infinity/.exec(T), e: [...document.querySelectorAll('.on-t')].filter(d => !d.textContent.trim()).length, small: [...document.querySelectorAll('main svg text:not(.on-host *)')].filter(e => e.getBoundingClientRect().height < 11).length }; });
      t(!er.length, at + ' error ' + er[0]); t(r.o <= 0, at + ' sideways ' + r.o); t(r.h && !r.x, at + ' text ' + r.x); t(!r.e, at + ' empty trend'); t(!r.small, at + ' small labels ' + r.small);
      if (['137181', 'E08000026', 'E92000001'].includes(pl) && ph === 'S') { await p.evaluate(() => scrollTo(0, 0)); const a = (await new Axe({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations; t(!a.length, at + ' axe ' + a.map(v => v.id + ' ' + v.nodes[0].target).join('; ')); }
    }
    await c.close();
  };
  const walk = async w => {
    const c = await b.newContext({ viewport: { width: w, height: 850 } }), p = await c.newPage(), at = () => p.getAttribute('#on-body', 'data-at'), to = (x, m) => p.waitForFunction(v => document.querySelector('#on-body').dataset.at === v, x, { timeout: 5000 }).then(() => t(1), async () => t(0, `${w} ${m}: at ${await at()}`));
    await p.goto(B + '/one/'); t(await p.waitForFunction(() => /^\d{6}allS$/.test(document.querySelector('#on-body').dataset.at || '')).then(() => 1, () => 0), w + ' opens on a secondary school');
    for (const [o, n] of [['personal', 'all'], ['leadership', 'staffing']]) { await p.goto(B + '/one/?p=E92000001&l=' + o); await to('E92000001' + n + 'S', 'the old ' + o + ' address'); }
    await p.goto(B + '/one/?p=E92000001');
    await p.click('#on-lens a:has-text("Staffing")'); await to('E92000001staffingS', 'choose a lens');
    await p.fill('#on-q', 'coventry'); await p.waitForSelector('#on-r a'); await p.keyboard.press('Enter'); await to('E08000026staffingS', 'search keeps the lens');
    await p.click('[data-ph="P"]'); await to('E08000026staffingP', 'primary schools');
    await p.click('#on-body tbody a >> nth=0'); const s = await p.waitForFunction(() => /^\d{6}staffingP$/.test(document.querySelector('#on-body').dataset.at)).then(() => 1, () => 0); t(s, w + ' a school in the list keeps the lens');
    await p.click('#on-lens a:has-text("Money")'); await p.waitForTimeout(400); t(/moneyP$/.test(await at()), w + ' money'); await p.click('#on-crumb a:has-text("West Midlands")'); await to('E12000005moneyP', 'up a level keeps the lens');
    await p.goBack(); await p.waitForTimeout(500); t(/^\d{6}moneyP$/.test(await at()), w + ' Back'); await p.goto(B + '/one/?p=999999'); await p.waitForTimeout(500); t(/not here/.test(await p.textContent('#on-name')), w + ' unknown place');
    await p.goto(B + '/one/?p=E08000026&ph=P'); await p.waitForSelector('.on-fil'); await p.fill('.on-fil', 'catholic'); t(await p.locator('#on-body tbody tr:visible').count() > 2, w + ' filter'); await c.close();
  };
  /* every Explorer section opened in a lens: it is drawn in the page, has no error and no sideways scroll, stays when the lens changes, and a school chosen inside it keeps the lens */
  const FR = [['137181', ['all', 'achievement', 'curriculum', 'attendance', 'inclusion', 'similar', 'about']], ['117823', ['all', 'achievement', 'attendance', 'inclusion', 'early', 'similar']], ['148585', ['attendance']], ['E08000026', ['attendance']], ['E12000005', ['attendance', 'achievement']], ['E92000001', ['all', 'attendance', 'achievement']]];
  const frames = async (w, pl, l) => {
    const c = await b.newContext({ viewport: { width: w, height: 850 }, reducedMotion: 'reduce' }), p = await c.newPage(), er = [], at = `${w} ${pl} ${l} section`; p.on('pageerror', e => er.push(e.message)); p.on('console', m => m.type() === 'error' && er.push(m.text()));
    const open = async () => { for (const s of await p.$$('.on-fold:not([open]) > summary')) await s.click(); const n = await p.locator('.on-fr').count(); for (let i = 0; i < n; i++) await p.locator('.on-fr').nth(i).scrollIntoViewIfNeeded(); await p.waitForFunction(() => [...document.querySelectorAll('.on-fr')].every(q => q.classList.contains('in')), null, { timeout: 15000 }).catch(() => 0); await p.waitForTimeout(1800); return n; };
    const look = () => p.evaluate(() => [...document.querySelectorAll('#on-body .on-host')].map(h => { const T = h.innerText.replace(/\s+/g, ' '); return [T.slice(0, 40), h.offsetHeight, T.length, /undefined|\bNaN\b|[Nn]ot found|did not load/.test(T)]; }));
    await p.goto(`${B}/one/?p=${pl}&l=${l}`); await p.waitForSelector('#on-body[data-at]', { timeout: 9000 }).catch(() => 0); t(await open() > 0, at + ' none');
    const o = await look(); t(o.length, at + ' nothing drawn'); for (const q of o) t(q[1] > 60 && q[2] > 60 && !q[3], at + ' ' + JSON.stringify(q)); t(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, at + ' sideways');
    const ids = await p.evaluate(() => { const s = {}; document.querySelectorAll('main [id]').forEach(e => { s[e.id] = (s[e.id] || 0) + 1; }); return Object.keys(s).filter(k => s[k] > 1); }); t(!ids.length, at + ' an id used twice: ' + ids);
    if (['137181', 'E08000026', 'E92000001'].includes(pl)) { const a = (await new Axe({ page: p }).include('#on-body').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations; t(!a.length, at + ' axe ' + a.map(v => v.id + ' ' + v.nodes.length + ' ' + v.nodes[0].target).join('; ')); }
    const to = l === 'attendance' ? 'achievement' : 'attendance'; await p.click(`#on-lens a[href*="l=${to}"]`); await p.waitForTimeout(500); await open(); await p.goBack(); await p.waitForTimeout(500); await open();
    const o2 = await look(); t(o2.length === o.length && o2.every((q, i) => q[1] > 60 && Math.abs(q[2] - o[i][2]) < 200), at + ' changed after another lens ' + JSON.stringify([o, o2]));
    if (pl === 'E08000026') { const a = p.locator('#on-body .on-host a[href*="/school/"]:visible').first(); if (await a.count()) { await a.click(); await p.waitForTimeout(2500); t(/^\d{6}attendance/.test(await p.getAttribute('#on-body', 'data-at')), at + ' a school inside it keeps the lens: ' + p.url()); } else t(0, at + ' no school link inside'); }
    t(!er.length, at + ' error ' + [...new Set(er)].join(' | ')); await c.close();
  };
  const J = (process.argv[3] ? [+process.argv[3]] : [1300, 375]).map(w => () => walk(w)); const WS = process.argv[3] ? [+process.argv[3]] : [1300, 375];
  for (const w of WS) for (const pl of PL) for (const ph of /^E/.test(pl) ? 'SP' : 'S') J.push(() => run(w, pl, ph));
  if (process.argv[4] === 'sections') { J.length = 0; for (const w of WS) for (const [pl, ls] of FR) for (const l of ls) J.push(() => frames(w, pl, l)); }
  await Promise.all([...Array(6)].map(async () => { while (J.length) await J.shift()(); })); await b.close();
  console.log(ok + ' ok, ' + bad.length + ' failed'); console.log([...new Set(bad)].slice(0, 25).join('\n')); process.exit(bad.length ? 1 : 0);
})();
