// Places Explorer: the gate to pass before any commit that touches site/places, scripts/build_places.py or the pages it
// shares with the Attendance Explorer. Uses the pages as a visitor would, then loads every kind of page at 375 and 1,300 px.
// Serve the site first: python3 -m http.server 8765 -d site      then: node scripts/check_places.js
// Fails (exit 1) on a console error, sideways scroll, text closer than 14 px to the edge of a phone, a chart without the
// shared chart bar, a visitor step that does not land where it should, or a rule the plan sets (no ranking, small numbers).
const { chromium } = require('playwright');
const fs = require('fs');
const H = 'http://localhost:8765';
(async () => {
  const b = await chromium.launch(); const fails = [];
  const fail = (what) => { fails.push(what); console.log('FAIL', what); };
  const mk = async (w) => { const p = await b.newPage({ viewport: { width: w, height: 844 } }); p.errs = [];
    p.on('console', (m) => m.type() === 'error' && p.errs.push(m.text())); p.on('pageerror', (e) => p.errs.push(String(e))); return p; };

  // 1. the front door opens a school at random; search finds a school; its area link; Back
  let p = await mk(390); await p.goto(H + '/places/'); await p.waitForTimeout(2500);
  const first = await p.locator('#pl-name').textContent();
  if (!first || first === 'Find a school') fail('front door opened no school');
  await p.fill('#pl-q', 'maricourt'); await p.waitForTimeout(1500); await p.keyboard.press('Enter'); await p.waitForTimeout(2000);
  if ((await p.locator('#pl-name').textContent()) !== 'Maricourt Catholic High School') fail('search did not open the school');
  await p.locator('#pl-areas a').first().click(); await p.waitForTimeout(2500);
  if ((await p.locator('#pa-name').textContent()) !== 'Sefton') fail('school page area link did not open its local authority: ' + await p.locator('#pa-name').textContent());
  if (!/ph=S/.test(p.url())) fail('area link lost the phase');
  await p.goBack(); await p.waitForTimeout(2000);
  if ((await p.locator('#pl-name').textContent()) !== 'Maricourt Catholic High School') fail('Back did not return to the school');
  if (p.errs.length) fail('console errors in visitor steps: ' + p.errs.slice(0, 2).join(' | '));
  await p.close();

  // 2. an area: search for it, switch phase, open a planning area, a school from its table
  p = await mk(1300); await p.goto(H + '/places/area/?k=a&id=E08000025'); await p.waitForTimeout(2500);
  await p.fill('#pa-q', 'leeds'); await p.waitForTimeout(1500); await p.keyboard.press('Enter'); await p.waitForTimeout(2500);
  if ((await p.locator('#pa-name').textContent()) !== 'Leeds') fail('area search did not open Leeds');
  await p.locator('#pa-ph button[data-p="S"]').click(); await p.waitForTimeout(1200);
  if (!/ph=S/.test(p.url()) || !/secondary/.test(await p.locator('#pa-head').textContent())) fail('phase switch did not follow through');
  await p.locator('#ax-secnav a', { hasText: 'Schools' }).click(); await p.waitForTimeout(1200);
  const rows = await p.locator('#pa-sch tbody tr').allTextContents();
  const names = await p.locator('#pa-sch tbody th').allTextContents();
  const sorted = names.slice().sort((a, c) => a.toLowerCase().localeCompare(c.toLowerCase()));
  if (names.join('|').toLowerCase() !== sorted.join('|').toLowerCase()) fail('schools are not listed alphabetically (rule 1)');
  if (rows.length < 10) fail('few schools listed for Leeds');
  await p.locator('#pa-pas tbody a').first().click(); await p.waitForTimeout(2500);
  if ((await p.locator('#pa-kind').textContent()) !== 'Planning area') fail('planning area link did not open a planning area');
  await p.locator('#ax-secnav a', { hasText: 'Schools' }).click(); await p.waitForTimeout(1000);
  await p.locator('#pa-sch tbody a').first().click(); await p.waitForTimeout(2500);
  if (!(await p.locator('#pl-name').textContent())) fail('school link from an area did not open a school');
  if (p.errs.length) fail('console errors in area steps: ' + p.errs.slice(0, 2).join(' | '));
  await p.close();

  // 3. random areas of each kind carry figures; "Show me another" moves on
  p = await mk(1300);
  for (const k of ['r', 'a', 'p', 'c']) { await p.goto(H + '/places/area/?k=' + k); await p.waitForTimeout(2500);
    const n = await p.locator('#pa-kpis .ax-kpi').count(); if (!n || !/id=/.test(p.url())) fail('random ' + k + ' opened with no figures or address'); }
  const before = await p.locator('#pa-name').textContent(); await p.locator('#pa-another').click(); await p.waitForTimeout(2500);
  if ((await p.locator('#pa-name').textContent()) === before) fail('Show me another did not move on');
  if (p.errs.length) fail('console errors on random areas: ' + p.errs.slice(0, 2).join(' | '));
  await p.close();

  // 4. small numbers: a school offering fewer than 10 places shows no preference breakdown in any year shown so
  const dir = 'site/places/data/sch'; let small = 0, leak = 0;
  for (const f of fs.readdirSync(dir)) for (const r of Object.values(JSON.parse(fs.readFileSync(dir + '/' + f)))) for (const o of r.off || []) { if (o[1] < 10) { small++; if (o.length > 2) leak++; } }
  if (leak) fail(leak + ' small school-years carry preferences'); console.log('small school-years without preferences:', small);

  // 5. every kind of page at phone and desktop widths
  const pages = ['/places/', '/places/school/?urn=104960', '/places/school/?urn=116234', '/places/school/?urn=120576', '/places/school/?urn=999999',
    '/places/england/', '/places/england/?tab=areas', '/places/england/?ph=S&tab=places', '/places/area/?k=r&id=E12000007&tab=areas', '/places/area/?k=a&id=E08000025&tab=schools',
    '/places/area/?k=a&id=E06000001&ph=S', '/places/area/?k=p&id=2010001', '/places/area/?k=c&id=E14001063&tab=schools', '/places/area/?k=a&id=NOPE'];
  for (const w of [375, 1300]) { p = await mk(w);
    for (const u of pages) { p.errs.length = 0; await p.goto(H + u); await p.waitForTimeout(2200);
      // a chart drawn in a closed tab has no bar to check, so open each tab in turn
      const tabs = await p.locator('#ax-secnav a:visible').count();
      const info = { sw: 0, bare: 0, edge: [] };
      for (let i = 0; i < Math.max(1, tabs); i++) {
        if (tabs) { await p.locator('#ax-secnav a:visible').nth(i).click(); await p.waitForTimeout(700); }
        const r = await p.evaluate((w) => ({ sw: document.documentElement.scrollWidth,
          bare: [...document.querySelectorAll('.ax-chart svg')].filter((s) => s.getClientRects().length && !s.closest('[data-chartbar]')).length,
          edge: w < 500 ? [...document.querySelectorAll('main p, main h2, main .ax-kpi, main th, main td')].filter((e) => e.offsetParent && !e.closest('.ax-tablewrap')).map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width && (r.left < 14 || r.right > w - 14)).map(([e]) => e.textContent.slice(0, 30)) : [] }), w);
        info.sw = Math.max(info.sw, r.sw); info.bare += r.bare; info.edge.push(...r.edge); }
      if (p.errs.length || info.sw > w || info.bare || info.edge.length) fail(`${w} ${u} scrollWidth ${info.sw} charts without a bar ${info.bare} near the edge ${JSON.stringify(info.edge.slice(0, 2))} ${p.errs.slice(0, 2).join(' | ')}`); }
    await p.close(); }
  // 6. the page function and the build agree on the number of school files
  const a = fs.readFileSync('functions/places/school/[urn].js', 'utf8').match(/SHARDS = (\d+)/)[1], c = fs.readFileSync('site/places/places.js', 'utf8').match(/SHARDS = (\d+)/)[1], d = fs.readFileSync('scripts/build_places.py', 'utf8').match(/SHARDS = (\d+)/)[1];
  if (a !== c || c !== d) fail(`SHARDS differ: function ${a}, page ${c}, build ${d}`);
  await b.close();
  console.log(fails.length ? fails.length + ' checks failed' : 'ALL PLACES CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
})();
