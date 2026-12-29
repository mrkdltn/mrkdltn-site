// Attendance Explorer: checks that use the pages as a visitor would. Serve the site on port 8765 first: python3 -m http.server 8765 -d site
// node scripts/check_attendance_ux.js <folder for screenshots>
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const out = process.argv[2]; const errs = [];
  const mk = async (w) => { const p = await b.newPage({ viewport: { width: w, height: 844 } }); p.on('console', (m) => m.type() === 'error' && errs.push(m.text())); p.on('pageerror', (e) => errs.push(String(e))); return p; };
  const one = async () => {
  // 1. school page: random landing has its own address; search picks a school; add a school to compare; Back works
  let p = await mk(390); await p.goto('http://localhost:8765/attendance/school/'); await p.waitForTimeout(2200);
  console.log('random landing address names a school:', /urn=\d+/.test(p.url()));
  await p.fill('#sx-q', 'chase high'); await p.waitForTimeout(1500); await p.keyboard.press('Enter'); await p.waitForURL(/explorer\/school\/141741/); errs.length = 0;          // since 29 December 2026 a school with a page in the Ofsted Explorer is read there; this plain server has no page functions, so only the address is checked (scripts/test_frame.cjs has the rest)
  console.log('after search:', p.url().split('8765')[1]); await p.goto('http://localhost:8765/attendance/school/?urn=141741'); await p.waitForTimeout(1500); console.log('by address:', await p.locator('#sx-name').textContent());
  console.log('tabs (school):', (await p.locator('#ax-secnav a:visible').allTextContents()).join(' | ')); await p.locator('#ax-secnav a', { hasText: 'Nearby and compare' }).click(); await p.waitForTimeout(700);          // comparing lives in its own tab
  await p.fill('#sx-q2', 'knole'); await p.waitForTimeout(1200); await p.keyboard.press('Enter'); await p.waitForTimeout(1500);
  console.log('after add:', p.url().split('8765')[1], '| rows', await p.locator('#sx-cmp tbody tr').count(), '| chips', await p.locator('#sx-chips button').count());
  // a school with no page in the Ofsted Explorer is read here, and Back returns to the one before
  await p.fill('#sx-q', 'warmingham'); await p.waitForTimeout(1200); await p.keyboard.press('Enter'); await p.waitForTimeout(1200); console.log('a school read here:', await p.locator('#sx-name').textContent());
  await p.goBack(); await p.waitForTimeout(1200); const back = await p.locator('#sx-name').textContent(); console.log('after Back:', back); if (!/Chase High/.test(back)) errs.push('BACK DID NOT RETURN: ' + back);
  console.log('first figure at px (school, phone):', await p.evaluate(() => Math.round(document.querySelector('.ax-kpi, .ax-reading').getBoundingClientRect().top + scrollY)));
  await p.close(); };
  // 2. group pages: nothing hidden is showing; first figure position; controls as menus; Showing strip
  const two = ([n, q]) => (async () => {
    const p = await mk(390); await p.goto('http://localhost:8765/attendance/group/?' + q); await p.waitForTimeout(2400);
    const i = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, shownFields: [...document.querySelectorAll('.ax-controls .ax-field')].filter((f) => f.offsetParent !== null).map((f) => f.querySelector('span').textContent).join(','),
      kinds: !!(document.querySelector('.ax-kinds') && document.querySelector('.ax-kinds').offsetParent), first: Math.round(document.querySelector('#gx-reading').getBoundingClientRect().top + scrollY), ctrlH: Math.round(document.querySelector('.ax-controls').getBoundingClientRect().height) }));
    console.log(n, JSON.stringify(i));
    if (n === 'la') { await p.screenshot({ path: out + '/ux-la-top.png' });
      await p.selectOption('#gx-pg-f select.ax-msel', { label: 'Free school meals' }); await p.selectOption('#gx-meas-f select.ax-msel', { label: 'Severe' }); await p.selectOption('#gx-view-f select.ax-msel', { label: 'Change in a year' }); await p.waitForTimeout(800);
      console.log('focus line:', await p.locator('.ax-focus').innerText());
      await p.evaluate(() => scrollTo(0, 2600)); await p.waitForTimeout(600); console.log('strip:', await p.locator('.ax-showing').innerText().catch(() => 'none')); await p.screenshot({ path: out + '/ux-la-scrolled.png' });
      const href = await p.evaluate(() => { const h = document.querySelector('.ax-hexes path'); return h ? 'hex present' : 'no hex'; }); console.log(href, '| address', p.url().split('?')[1]); }
    await p.close();
  })();
  // 3. desktop sanity and random examples carry a pooled figure
  const three = async () => { const p = await mk(1300); for (const k of ['w', 'a', 'c', 'y']) { await p.goto('http://localhost:8765/attendance/group/?k=' + k); await p.waitForTimeout(2200); console.log('random', k, '|', (await p.locator('#gx-name').textContent()).slice(0, 30), '| kpis', await p.locator('#gx-kpis .ax-kpi').count(), '| address has id', /id=/.test(p.url())); }
  // trusts are not published: a trust address goes to the front page, the menu has no Trusts, and search offers no trust
  await p.goto('http://localhost:8765/attendance/group/?k=t&id=1337'); await p.waitForTimeout(2500);
  const noTrust = { redirected: !/\/attendance\/group\//.test(p.url())          /* the front page opens a school, so the address moves on from the trust */, menu: (await p.locator('.ax-nav a').allTextContents()).join('|') };
  await p.goto('http://localhost:8765/attendance/group/?k=a&id=E08000025'); await p.waitForTimeout(2200); await p.fill('#gx-q', 'trust'); await p.waitForTimeout(1500); noTrust.search = (await p.locator('#gx-list li small').allTextContents()).filter((t) => /^Trust/.test(t)).length;
  console.log('trusts withheld:', JSON.stringify(noTrust)); if (!noTrust.redirected || /Trusts/.test(noTrust.menu) || noTrust.search) errs.push('TRUSTS ARE REACHABLE: ' + JSON.stringify(noTrust));
  };
  await Promise.all([one(), three(), ...[['ward', 'k=w&id=E05000954'], ['la', 'k=a&id=E08000025&phase=S'], ['con', 'k=c&id=E14001063']].map(two)]);          // side by side, a page each
  console.log('errors:', errs.slice(0, 4)); await b.close();
})();
