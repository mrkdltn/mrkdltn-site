// A browser a review agent can use one step at a time, as a visitor would. The browser stays open between commands and closes itself after 15 quiet minutes.
//   node scripts/review/browse.cjs open  <visit> <address> [--wide]     a phone (390 x 844) unless --wide (1400 x 860)
//   node scripts/review/browse.cjs look  <visit>                        what is on screen: a picture, the words, and numbered things to tap
//   node scripts/review/browse.cjs tap   <visit> <number | "words on it" | "x y">
//   node scripts/review/browse.cjs type  <visit> <number> "text"        then: press <visit> Enter
//   node scripts/review/browse.cjs scroll <visit> <screens>             1 is a screen down, -1 a screen up, 0 the top
//   node scripts/review/browse.cjs back  <visit>    |    close <visit>    |    steps <visit> (every step so far, to repeat them)
const fs = require('fs'), http = require('http'), { spawn } = require('child_process'), { priv } = require('./paths.cjs');
const [, , cmd, visit, ...rest] = process.argv;
const die = (m) => { console.error(m); process.exit(1); };
if (!cmd || !/^[a-z0-9-]{1,40}$/i.test(visit || '')) die(fs.readFileSync(__filename, 'utf8').split('\n').slice(0, 7).map((l) => l.slice(3)).join('\n'));
const file = priv('visits', visit, 'browser.json'), log = priv('visits', visit, 'steps.txt');

const ask = (body) => new Promise((ok, bad) => { const s = JSON.parse(fs.readFileSync(file, 'utf8'));
  const r = http.request({ host: '127.0.0.1', port: s.port, method: 'POST', headers: { 'x-key': s.key } }, (m) => { let t = ''; m.on('data', (c) => t += c); m.on('end', () => m.statusCode === 200 ? ok(t) : bad(new Error(t))); });
  r.on('error', () => bad(new Error('that visit has closed: open it again'))); r.setTimeout(90000, () => r.destroy()); r.end(JSON.stringify(body)); });

async function serve() {
  const { chromium, SITE } = require('./quiet.cjs'), wide = rest.includes('--wide');
  const b = await chromium.launch(), c = await b.newContext(wide ? { viewport: { width: 1400, height: 860 } } : { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  let page, n = 0, notes = []; const H = wide ? 860 : 844;
  await c.route('**/*', (r) => { const q = r.request(); let top = q.isNavigationRequest(); if (top) try { top = q.frame().parentFrame() === null; } catch (e) { /* a new tab has no frame yet: it is the top */ } if (top && !SITE.test(new URL(q.url()).hostname)) { notes.push('that link leaves the site, for ' + q.url()); return r.abort(); } return r.fallback(); });
  const watch = (p) => { page = p; p.on('pageerror', (e) => notes.push('page error: ' + String(e).slice(0, 200))); p.on('dialog', (d) => { notes.push('the page said: ' + d.message()); d.dismiss(); }); p.on('download', (d) => notes.push('a file was offered: ' + d.suggestedFilename())); p.on('close', () => { const l = c.pages(); if (l.length && page === p) page = l[l.length - 1]; }); };
  await c.newPage().then(watch);
  // a link that opens a new tab: follow it on the site, and stay where we are if it leaves
  c.on('page', async (p) => { const from = page; watch(p); await p.waitForLoadState('domcontentloaded').catch(() => {}); if (!p.isClosed() && !/^https?:/.test(p.url())) { page = from; await p.close().catch(() => {}); } });
  const settle = async () => { await page.waitForLoadState('domcontentloaded').catch(() => {}); await page.waitForTimeout(1500); };
  const look = async () => {
    const png = priv('visits', visit, String(++n).padStart(3, '0') + '.png'); await page.screenshot({ path: png });
    const v = await page.evaluate(() => { const vis = (e) => { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom < 1 || r.top > innerHeight - 1 || r.right < 1 || r.left > innerWidth - 1) return false; const s = getComputedStyle(e); if (s.visibility === 'hidden' || s.opacity === '0') return false; const x = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2)), t = document.elementFromPoint(x, y); return !!t && (e.contains(t) || t.contains(e)); };
      window.__rv = [...document.querySelectorAll('a[href],button,input,select,textarea,summary,label[for],[role=button],[role=tab],[role=switch],[role=option],[role=slider]')].filter(vis);
      const things = window.__rv.slice(0, 80).map((e, i) => { const r = e.getBoundingClientRect(), name = (e.getAttribute('aria-label') || e.innerText || e.placeholder || e.title || e.value || '').replace(/\s+/g, ' ').trim().slice(0, 70); return `${i + 1}. ${e.tagName === 'A' ? 'link' : e.tagName.toLowerCase()} "${name}"${e.value && e.tagName !== 'BUTTON' ? ' = ' + String(e.value).slice(0, 40) : ''} (${Math.round(r.width)}x${Math.round(r.height)})`; });
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), words = []; let t; while ((t = w.nextNode())) { if (!t.data.trim() || !t.parentElement || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(t.parentElement.tagName)) continue; const g = document.createRange(); g.selectNodeContents(t); const r = g.getBoundingClientRect(); if (r.height && r.bottom > 0 && r.top < innerHeight && vis(t.parentElement)) words.push(t.data.trim()); }
      return { title: document.title, y: scrollY, h: document.documentElement.scrollHeight, things, words: words.join(' | ').replace(/\s+/g, ' ').slice(0, 2500) }; });
    const out = [`address: ${page.url()}`, `title: ${v.title}`, `screen ${(v.y / H + 1).toFixed(1)} of ${(v.h / H).toFixed(1)}`, `picture: ${png}`, ...notes.map((x) => 'note: ' + x), 'words on screen: ' + v.words, 'things to tap:', ...v.things].join('\n'); notes = []; return out; };
  const act = { look, async open(a) { await page.goto(a, { waitUntil: 'domcontentloaded', timeout: 60000 }); await settle(); return look(); },
    async tap(a) { let m; if (/^\d+$/.test(a)) { const h = (await page.evaluateHandle((i) => (window.__rv || [])[i], a - 1)).asElement(); if (!h) throw new Error('nothing has that number: look again'); await h.click({ timeout: 10000 }); }
      else if ((m = a.match(/^(\d+) (\d+)$/))) await (wide ? page.mouse.click(+m[1], +m[2]) : page.touchscreen.tap(+m[1], +m[2])); else await page.getByText(a).filter({ visible: true }).first().click({ timeout: 10000 }); await settle(); return look(); },
    async type(i, text) { const h = (await page.evaluateHandle((k) => (window.__rv || [])[k], i - 1)).asElement(); if (!h) throw new Error('nothing has that number: look again'); if (await h.evaluate((e) => e.tagName) === 'SELECT') await h.selectOption({ label: text }); else { await h.click(); await h.fill(''); await page.keyboard.type(text, { delay: 40 }); } await settle(); return look(); },
    async press(k) { await page.keyboard.press(k); await settle(); return look(); },
    async scroll(k) { await page.evaluate(([s, h]) => s === 0 ? scrollTo(0, 0) : scrollBy(0, s * h * 0.9), [+k, H]); await page.waitForTimeout(900); return look(); },
    async back() { await page.goBack({ waitUntil: 'domcontentloaded' }); await settle(); return look(); } };
  const key = require('crypto').randomBytes(16).toString('hex'); let timer; const end = async () => { fs.rmSync(file, { force: true }); await b.close().catch(() => {}); process.exit(0); };
  const wind = () => { clearTimeout(timer); timer = setTimeout(end, 15 * 60000); }; wind();
  const s = http.createServer((q, r) => { let t = ''; q.on('data', (x) => t += x); q.on('end', async () => { if (q.headers['x-key'] !== key) { r.statusCode = 403; return r.end('no'); } wind(); const { cmd: k, args } = JSON.parse(t);
    if (k === 'close') { r.end('closed'); return setTimeout(end, 50); } try { if (!Object.hasOwn(act, k)) throw new Error('no such step: ' + k); r.end(await act[k](...args)); } catch (e) { r.statusCode = 400; r.end(String(e.message).split('\n')[0]); } }); });
  s.listen(0, '127.0.0.1', () => { fs.writeFileSync(file, JSON.stringify({ port: s.address().port, key }), { mode: 0o600 }); });
}

(async () => {
  if (cmd === '_serve') return serve();
  if (cmd === 'steps') return console.log(fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : 'no steps');
  if (cmd === 'open') {
    const { SITE } = require('./quiet.cjs'); let u; try { u = new URL(rest[0]); } catch (e) { die('give a whole address, such as https://mrkdltn.com/'); }
    if (!/^https?:$/.test(u.protocol) || !SITE.test(u.hostname)) die('only mrkdltn.com, its previews and a local copy can be opened');
    if (fs.existsSync(file)) { await ask({ cmd: 'close', args: [] }).catch(() => {}); fs.rmSync(file, { force: true }); }
    fs.writeFileSync(log, ''); spawn(process.execPath, [__filename, '_serve', visit, ...rest.slice(1)], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    for (let i = 0; i < 100 && !fs.existsSync(file); i++) await new Promise((r) => setTimeout(r, 200)); if (!fs.existsSync(file)) die('the browser did not start'); await new Promise((r) => setTimeout(r, 100)); }
  fs.appendFileSync(log, [cmd, ...rest].map((x) => JSON.stringify(x)).join(' ') + '\n');
  console.log(await ask({ cmd, args: cmd === 'open' ? rest.slice(0, 1) : rest }));
})().catch((e) => die(e.message));
