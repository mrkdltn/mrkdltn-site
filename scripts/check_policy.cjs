/* Use /policy/ as a visitor would, at four widths.  node scripts/check_policy.cjs [address] [folder for pictures] */
const {chromium} = require('playwright');
const base = process.argv[2] || 'http://localhost:8765', out = process.argv[3];
let bad = 0;
const ok = (n, c, d) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + n + (c || d === undefined ? '' : ' ' + JSON.stringify(d))); };
(async () => {
  const b = await chromium.launch();
  const open = async (w, path, more) => { const p = await b.newPage({viewport: {width: w, height: 900}, ...more}); p.errs = []; p.on('pageerror', (x) => p.errs.push('' + x)); p.on('console', (m) => m.type() === 'error' && p.errs.push(m.text())); const day = /today=([\d-]+)/.exec(path); if (day) await p.clock.setFixedTime(new Date(day[1] + 'T12:00:00Z')); /* the live site ignores ?today= */ await p.goto(base + path); await p.waitForSelector('.p-fil:not([hidden])', {timeout: 15000}); return p; };
  const vis = (p, s) => p.locator(s + ':visible').count();
  await Promise.all([
    (async () => {
      const h = await (await fetch(base + '/policy/')).text(), r = await fetch(base + '/policy/what-changes-when.pdf'), b = Buffer.from(await r.arrayBuffer());
      ok('wall chart: linked, and a PDF of one page', h.includes('href="/policy/what-changes-when.pdf"') && r.ok && b.subarray(0, 5).toString() === '%PDF-' && (b.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length === 1, r.status);
    })(),
    ...[375, 768, 1100, 1900].map(async (w) => {
      const p = await open(w, '/policy/'); await p.evaluate(() => document.fonts.ready);
      const r = await p.evaluate(() => { const W = innerWidth, t = [...document.querySelectorAll('main p,main h1,main h2,main h3,main li,main select,main label')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < 14 || r.right > W - 14); }).map((e) => e.textContent.slice(0, 40)); const cut = [...document.querySelectorAll('.pg-c a span,.pg-r h3')].filter((e) => e.offsetWidth && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent); return {over: document.documentElement.scrollWidth - W, t, cut}; });
      ok(w + ' px: no sideways scroll, text clear of the edges, nothing cut', r.over <= 0 && !r.t.length && !r.cut.length, r);
      if (out) await p.screenshot({path: `${out}/policy-${w}.png`, fullPage: true});
      ok(w + ' px: no errors', !p.errs.length, p.errs);
    }),
    (async () => {
      const p = await open(375, '/policy/?today=2026-12-28');
      const all = await vis(p, '.pe');
      ok('next three are shown, with days left', (await p.locator('#p-next li').count()) === 3 && /In 3 days/.test(await p.locator('#p-next').textContent()), await p.locator('#p-next').textContent());
      ok('every mark leads to an entry', await p.evaluate(() => [...document.querySelectorAll('.pg-c a,.pl a')].every((a) => document.querySelector('.pe' + a.getAttribute('href')))) && (await p.locator('.pg-c a').count()) === all);
      await p.selectOption('#f-th', 'send'); const n = await vis(p, '.pe');
      ok('a topic narrows the list and the address follows', n > 0 && n < all && /topic=send/.test(p.url()), [n, p.url()]);
      await p.locator('.pg-c a[data-id="new-gcses"]').click();
      ok('a mark whose entry is hidden shows it again', await p.locator('#new-gcses').isVisible() && (await vis(p, '.pe')) === all);
      await p.selectOption('#p-group', '5');
      ok('a year group shows its own ladder only', (await vis(p, '.pl')) === 1 && /Year 8 reading check is a requirement/.test(await p.locator('.pl:visible').textContent()) && /year=5/.test(p.url()));
      await p.selectOption('#f-ph', 'F'); await p.selectOption('#f-th', 'day');
      ok('no match says so', /No dated change/.test(await p.locator('#p-count').textContent()));
      await p.reload(); await p.waitForSelector('.p-fil:not([hidden])');
      ok('a shared address opens the same view', (await p.inputValue('#p-group')) === '5' && (await p.inputValue('#f-th')) === 'day');
      await p.selectOption('#f-th', ''); await p.selectOption('#f-ph', '');
      const sh = p.locator('#school-food'), was = await sh.locator('.pe-d').isVisible(); await sh.locator('h3 button').click();
      ok('on a phone an entry folds and opens', !was && await sh.locator('.pe-d').isVisible());
      await p.locator('.pg-c a[data-id="a-levels"]').click(); ok('a mark opens its entry', await p.locator('#a-levels .pe-d').isVisible());
      const small = await p.evaluate(() => [...document.querySelectorAll('.pg-c a')].filter((a) => { const r = a.getBoundingClientRect(); return r.width < 24 || r.height < 24; }).length);
      ok('marks are at least 24 px to tap', !small, small);
    })(),
    (async () => {
      const p = await open(1100, '/policy/?today=2028-10-01');
      const t = await p.locator('#p-next').textContent();
      ok('on a later day, past dates are marked and next moves on', (await p.locator('.pe-w em', {hasText: 'Date passed'}).count()) > 15 && !/2027/.test(t), t);
      const q = await open(1100, '/policy/?today=2040-01-01');
      ok('when every date has passed, Next goes', await q.locator('#p-nx').isHidden());
      const f = await b.newPage({javaScriptEnabled: false}); await f.goto(base + '/policy/');
      ok('reads without scripts', (await vis(f, '.pe')) > 20 && (await vis(f, '#p-next li')) === 3);
      const c = await p.request.get(base + '/policy/dates.ics'), x = await c.text();
      ok('calendar file: whole events, short lines', c.ok() && x.split('BEGIN:VEVENT').length === x.split('END:VEVENT').length && x.split('\r\n').every((l) => Buffer.byteLength(l) <= 75), c.status());
    })()]);
  await b.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
