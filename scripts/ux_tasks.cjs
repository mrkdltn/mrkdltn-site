// Twelve real tasks on a slowed phone (4x CPU, slow 4G), from the home page (docs/ux-tasks-2026-12.md). node scripts/ux_tasks.cjs <base> <out.json>; ONLY=T1,T2 runs some
const { chromium } = require('playwright');
const BASE = process.argv[2] || 'https://mrkdltn.com', OUT = process.argv[3] || 'ux.json';
const T = [];
const task = (id, ask, fn) => T.push({ id, ask, fn });

// helpers that count what a visitor does
function kit(p, rec) {
  const tap = async (sel, o = {}) => { rec.taps++; const l = typeof sel === 'string' ? p.locator(sel).first() : sel; await l.scrollIntoViewIfNeeded({ timeout: 15000 }); rec.scrollPx += Math.max(0, await p.evaluate(() => scrollY) - rec._y); rec._y = await p.evaluate(() => scrollY); await l.click({ timeout: 15000, ...o }); };
  const type = async (sel, text) => { rec.taps++; rec.typed += text.length; await p.locator(sel).first().click({ timeout: 15000 }); await p.locator(sel).first().fill(text); };
  const go = async (u) => { await p.goto(BASE + u, { waitUntil: 'domcontentloaded', timeout: 60000 }); rec._y = 0; };
  // the goal is reached when it is visible; how far a reader scrolls to it is counted
  const goal = async (sel, what) => { const l = p.locator(sel).first(); await l.waitFor({ state: 'attached', timeout: 30000 }); const y = await l.evaluate((e) => e.getBoundingClientRect().top + scrollY);
    rec.goalY = Math.round(y); rec.screens = +(y / 844).toFixed(1); await l.scrollIntoViewIfNeeded({ timeout: 15000 }); await l.waitFor({ state: 'visible', timeout: 30000 }); rec.goal = what; };
  return { tap, type, go, goal };
}

task('T1', 'What grades did Ofsted give my school?', async (p, k) => {
  await k.go('/'); await k.type('#find', 'chase high'); await k.tap('#find-list a[href^="/explorer/school/"]'); await k.goal('h2:has-text("Report card")', 'report card section'); });
task('T2', 'Is my school\'s absence high or low for schools like it?', async (p, k) => {
  await k.go('/'); await k.type('#find', 'chase high'); await k.tap('#find-list a[href^="/attendance/school/"]'); await k.goal('h2:has-text("similar")', 'the similar-schools heading'); });
task('T3', 'Is absence in my local authority getting better?', async (p, k) => {
  await k.go('/'); await k.type('#find', 'birmingham'); await k.tap('#find-list a[href*="k=a"]'); await k.goal('#gx-hist', 'year by year chart'); });
task('T4', 'Get that chart as a picture for governors', async (p, k) => {
  await k.go('/attendance/group/?k=a&id=E08000025'); await k.goal('#gx-hist', 'chart'); const d = p.waitForEvent('download', { timeout: 30000 }); await k.tap('#gx-hist ~ .md-bar button:has-text("PNG")'); await d; });
task('T5', 'What report cards came out this week?', async (p, k) => {
  await k.go('/'); await k.tap('a[href^="/explorer/week/"]'); await k.goal('main h1', 'the week\'s headline'); });
task('T6', 'Compare my school with another nearby', async (p, k) => {
  await k.go('/attendance/school/141741/'); await k.goal('#sx-name', 'school'); if (await p.locator('#sx-cmp-go').count()) await k.tap('#sx-cmp-go'); await k.type('#sx-q2', 'cecil jones'); await p.waitForTimeout(1200); await p.keyboard.press('Enter'); rec(p); await k.goal('#sx-cmp tbody tr:nth-child(2)', 'side-by-side table with two schools'); });
task('T7', 'What changes for history in the draft curriculum?', async (p, k) => {
  await k.go('/'); await k.type('#find', 'history'); await k.tap('#find-list a[href*="/curriculum/"]'); await k.goal('h1', 'the subject\'s headline'); });
task('T8', 'Play today\'s Educated Guess', async (p, k) => {
  await k.go('/'); await k.goal('a[href^="/guess/"]:visible', 'first visible link to the game'); await k.tap('a[href^="/guess/"]:visible'); });
task('T9', 'Absence in my constituency, from my postcode', async (p, k, rec) => {
  await k.go('/'); await k.type('#find', 'SS9 3NA'); await p.locator('#find-list a').first().waitFor({ timeout: 30000 }).catch(() => {});
  const txt = await p.locator('#find-list').innerText(); rec.found = txt.replace(/\s+/g, ' ').slice(0, 200);
  if (!/Constituency/.test(txt)) throw new Error('a postcode finds schools near it but not its constituency or area: ' + rec.found); });
task('T10', 'Go from my school\'s report card to its attendance', async (p, k) => {
  await k.go('/explorer/school/141741/'); await k.tap('#oe-switch a:has-text("Attendance"), #oe-switch :text("Attendance")'); await k.goal('#sx-kpis', 'attendance figures'); });
task('T11', 'Where do these figures come from?', async (p, k) => {
  await k.go('/explorer/school/141741/'); await k.goal('h2:has-text("How the Explorer works")', 'the method'); });
task('T12', 'Tell the site what to improve', async (p, k) => {
  await k.go('/attendance/school/141741/'); await k.goal('#feedback textarea, #feedback form', 'feedback form'); });
function rec() {}

(async () => {
  const b = await chromium.launch(); const results = [];
  const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
  for (const t of T) { if (only && !only.includes(t.id)) continue;
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, acceptDownloads: true,
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36 mrkdltn-ux-check' });
    const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p);
    await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const r = { id: t.id, ask: t.ask, taps: 0, typed: 0, scrollPx: 0, _y: 0, errors: [], bytes: 0, pages: [] };
    p.on('console', (m) => m.type() === 'error' && !/cloudflareinsights/.test(m.text()) && r.errors.push(m.text().slice(0, 160)));
    p.on('pageerror', (e) => r.errors.push(String(e).slice(0, 160)));
    p.on('response', async (res) => { try { const h = res.headers()['content-length']; if (h) r.bytes += +h; } catch (e) {} });
    p.on('framenavigated', (f) => { if (f === p.mainFrame()) r.pages.push(f.url().replace(BASE, '')); });
    await p.addInitScript(() => { window.__cls = 0; window.__lcp = 0; try { new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: 'layout-shift', buffered: true });
      new PerformanceObserver((l) => l.getEntries().forEach((e) => { window.__lcp = e.startTime; })).observe({ type: 'largest-contentful-paint', buffered: true }); } catch (e) {} });
    const t0 = Date.now(); const k = kit(p, r);
    try { await t.fn(p, k, r); r.ok = true; } catch (e) { r.ok = false; r.fail = String(e.message || e).split('\n')[0].slice(0, 200); }
    r.seconds = +((Date.now() - t0) / 1000).toFixed(1);
    try { Object.assign(r, await p.evaluate(() => ({ cls: +window.__cls.toFixed(3), lcp: Math.round(window.__lcp), height: document.documentElement.scrollHeight, sideways: document.documentElement.scrollWidth > innerWidth + 1,
      small: [...document.querySelectorAll('a, button, input, select, [role=tab]')].filter((e) => { const b = e.getBoundingClientRect(); return e.offsetParent && b.width > 0 && b.height > 0 && b.height < 32 && !e.closest('p, li, td') && getComputedStyle(e).visibility !== 'hidden'; }).length }))); } catch (e) {}
    await p.screenshot({ path: OUT.replace('.json', '-' + t.id + '.png') }).catch(() => {});
    delete r._y; results.push(r); console.log(JSON.stringify(r)); await ctx.close();
  }
  require('fs').writeFileSync(OUT, JSON.stringify(results, null, 1)); await b.close();
})();
